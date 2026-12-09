package org.wmcommunity.android.independent;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

/** Explicit, read-only OAuth connection. Credentials remain in process memory. */
@CapacitorPlugin(name = "WorldMonitorMcp")
public class WorldMonitorMcpPlugin extends Plugin {
    private static final String ORIGIN = "https://worldmonitor.app";
    private static final String VERSION = "2025-11-25";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final SecureRandom random = new SecureRandom();
    private String token, refreshToken, clientId, sessionId, protocol = VERSION;
    private long expiresAt;
    private int id = 0;
    private final Set<String> allowed = new HashSet<>();

    private interface Work { JSObject run() throws Exception; }
    private void submit(PluginCall call, Work work) {
        executor.execute(() -> {
            try { call.resolve(work.run()); }
            catch (Exception e) {
                // Never expose URLs, callback parameters, tokens or raw exceptions to logs.
                call.reject(e instanceof SafeError ? e.getMessage() : "MCP connection failed. Check internet and try again.");
            }
        });
    }
    private static class SafeError extends Exception { SafeError(String s) { super(s); } }
    private String nonce() {
        byte[] data = new byte[32]; random.nextBytes(data);
        return Base64.encodeToString(data, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }
    private static String enc(String s) throws Exception { return URLEncoder.encode(s, "UTF-8"); }
    private static String form(String... args) throws Exception {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < args.length; i += 2) {
            if (i > 0) s.append('&'); s.append(enc(args[i])).append('=').append(enc(args[i + 1]));
        }
        return s.toString();
    }
    private JSONObject post(String path, String body, String type, boolean mcp, boolean auth) throws Exception {
        HttpsURLConnection c = (HttpsURLConnection) new URL(ORIGIN + path).openConnection();
        c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000); c.setReadTimeout(20000);
        c.setRequestMethod("POST"); c.setDoOutput(true);
        c.setRequestProperty("Content-Type", type);
        c.setRequestProperty("Accept", mcp ? "application/json, text/event-stream" : "application/json");
        c.setRequestProperty("Cache-Control", "no-store");
        if (mcp) {
            c.setRequestProperty("MCP-Protocol-Version", protocol);
            if (auth && sessionId != null) c.setRequestProperty("Mcp-Session-Id", sessionId);
        }
        if (auth && token != null) c.setRequestProperty("Authorization", "Bearer " + token);
        try {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(bytes.length);
            try (OutputStream out = c.getOutputStream()) { out.write(bytes); }
            int status = c.getResponseCode();
            if (status < 200 || status >= 300) throw new SafeError("World Monitor returned HTTP " + status + ". No automatic retry.");
            if (mcp && auth && c.getHeaderField("Mcp-Session-Id") != null) sessionId = c.getHeaderField("Mcp-Session-Id");
            if (status == 202 || status == 204) return new JSONObject();
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] b = new byte[8192]; int n;
                while ((n = in.read(b)) != -1) {
                    if (out.size() + n > 8_000_000) throw new SafeError("MCP response exceeded size limit.");
                    out.write(b, 0, n);
                }
                String raw = out.toString("UTF-8");
                if (raw.trim().isEmpty()) return new JSONObject();
                if (raw.trim().startsWith("{")) return new JSONObject(raw);
                for (String line : raw.split("\\r?\\n")) {
                    if (!line.startsWith("data:")) continue;
                    JSONObject item = new JSONObject(line.substring(5).trim());
                    if (item.has("id") && (item.has("result") || item.has("error"))) return item;
                }
                throw new SafeError("No usable MCP response.");
            }
        } finally { c.disconnect(); }
    }
    private JSONObject rpc(String method, JSONObject params, boolean auth) throws Exception {
        JSONObject request = new JSONObject().put("jsonrpc", "2.0").put("method", method).put("params", params);
        int requestId = ++id;
        if (!method.startsWith("notifications/")) request.put("id", requestId);
        JSONObject reply = post("/mcp", request.toString(), "application/json", true, auth);
        if (method.startsWith("notifications/")) return reply;
        if (reply.optInt("id", -1) != requestId) throw new SafeError("MCP response ID mismatch.");
        if (reply.has("error")) throw new SafeError("MCP request declined (code " + reply.getJSONObject("error").optInt("code") + "). Check allowance or access.");
        JSONObject result = reply.optJSONObject("result");
        if (result == null) throw new SafeError("MCP result missing.");
        return result;
    }
    private void clear() { token = null; refreshToken = null; clientId = null; sessionId = null; expiresAt = 0; protocol = VERSION; }
    private boolean signedIn() { return token != null && System.currentTimeMillis() < expiresAt; }
    private static void answer(Socket socket, boolean ok) throws IOException {
        String text = ok ? "Authorization received. Return to World Monitor Independent." : "Invalid callback. Return to the app or continue signing in.";
        byte[] data = text.getBytes(StandardCharsets.UTF_8);
        OutputStream out = socket.getOutputStream();
        out.write(("HTTP/1.1 " + (ok ? "200 OK" : "400 Bad Request") + "\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: " + data.length + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(data); out.flush();
    }
    private String callback(ServerSocket server, String state) throws Exception {
        long deadline = System.currentTimeMillis() + 180_000;
        while (System.currentTimeMillis() < deadline) {
            server.setSoTimeout((int)Math.max(1, deadline - System.currentTimeMillis()));
            try (Socket socket = server.accept()) {
                socket.setSoTimeout(3000);
                // Bounded request line; never log the authorization code.
                ByteArrayOutputStream line = new ByteArrayOutputStream();
                InputStream in = socket.getInputStream();
                int ch; while ((ch = in.read()) != -1 && ch != '\n' && line.size() < 8192) line.write(ch);
                if (line.size() >= 8192) { answer(socket, false); continue; }
                String[] fields = line.toString("UTF-8").trim().split(" ");
                // Drain bounded HTTP headers before replying so the browser sees a clean response.
                int headerBytes = 0, previous = 0, end = 0;
                while ((ch = in.read()) != -1 && ++headerBytes <= 16384) {
                    if (ch == '\n' && (previous == '\n' || end == 3)) break;
                    end = (end == 0 && ch == '\r') ? 1 : (end == 1 && ch == '\n') ? 2 : (end == 2 && ch == '\r') ? 3 : ch == '\r' ? 1 : 0;
                    previous = ch;
                }
                if (headerBytes > 16384) { answer(socket, false); continue; }
                if (fields.length != 3 || !"GET".equals(fields[0])) { answer(socket, false); continue; }
                Uri uri = Uri.parse(fields[1]);
                String issuer = uri.getQueryParameter("iss");
                boolean valid = !uri.isAbsolute() && "/wm-oauth".equals(uri.getPath()) && state.equals(uri.getQueryParameter("state")) && (issuer == null || ORIGIN.equals(issuer));
                if (!valid) { answer(socket, false); continue; }
                String code = uri.getQueryParameter("code");
                boolean success = code != null && !code.isEmpty() && code.length() < 2048 && uri.getQueryParameter("error") == null;
                answer(socket, success);
                if (!success) throw new SafeError("Authorization declined or cancelled.");
                return code;
            } catch (SocketTimeoutException timeout) { if (System.currentTimeMillis() >= deadline) break; }
        }
        throw new SafeError("Sign-in timed out. Try again when ready.");
    }
    @PluginMethod public void signIn(PluginCall call) {
        submit(call, () -> {
            if (signedIn()) return new JSObject().put("connected", true);
            if (refreshToken != null || token != null) throw new SafeError("Session expired. Disconnect before signing in again.");
            clear();
            try (ServerSocket listener = new ServerSocket(0, 4, InetAddress.getByName("127.0.0.1"))) {
                String redirect = "http://127.0.0.1:" + listener.getLocalPort() + "/wm-oauth";
                String verifier = nonce(), state = nonce();
                String challenge = Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)), Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
                JSONObject registration = new JSONObject().put("client_name", "World Monitor Independent Android")
                    .put("redirect_uris", new JSONArray().put(redirect)).put("token_endpoint_auth_method", "none");
                clientId = post("/oauth/register", registration.toString(), "application/json", false, false).getString("client_id");
                String url = ORIGIN + "/oauth/authorize?" + form("client_id", clientId, "redirect_uri", redirect,
                    "response_type", "code", "code_challenge", challenge, "code_challenge_method", "S256", "state", state, "scope", "mcp");
                CountDownLatch launched = new CountDownLatch(1);
                AtomicBoolean opened = new AtomicBoolean(false);
                getActivity().runOnUiThread(() -> {
                    try { getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); opened.set(true); }
                    catch (RuntimeException ignored) {}
                    finally { launched.countDown(); }
                });
                if (!launched.await(10, TimeUnit.SECONDS) || !opened.get()) throw new SafeError("Could not open the official sign-in page.");
                String code = callback(listener, state);
                JSONObject response = post("/oauth/token", form("grant_type", "authorization_code", "client_id", clientId, "code", code, "redirect_uri", redirect, "code_verifier", verifier), "application/x-www-form-urlencoded", false, false);
                token = response.getString("access_token");
                refreshToken = response.optString("refresh_token", null);
                expiresAt = System.currentTimeMillis() + Math.max(0, response.optLong("expires_in", 3600) - 30) * 1000;
                JSONObject init = rpc("initialize", new JSONObject().put("protocolVersion", VERSION).put("capabilities", new JSONObject()).put("clientInfo", new JSONObject().put("name", "World Monitor Independent Android").put("version", "1.0")), true);
                protocol = init.getString("protocolVersion");
                if (!Set.of("2025-11-25", "2025-06-18", "2025-03-26").contains(protocol)) throw new SafeError("Unsupported MCP protocol version.");
                rpc("notifications/initialized", new JSONObject(), true);
                return new JSObject().put("connected", true);
            } catch (Exception e) { clear(); throw e; }
        });
    }
    @PluginMethod public void status(PluginCall call) { submit(call, () -> new JSObject().put("connected", signedIn())); }
    @PluginMethod public void disconnect(PluginCall call) {
        submit(call, () -> {
            boolean revoked = true;
            try {
                String revoke = refreshToken != null ? refreshToken : token;
                if (revoke != null) post("/oauth/revoke", form("client_id", clientId, "token", revoke), "application/x-www-form-urlencoded", false, false);
            } catch (Exception e) { revoked = false; }
            finally { clear(); }
            return new JSObject().put("revoked", revoked);
        });
    }
    @PluginMethod public void catalog(PluginCall call) {
        submit(call, () -> {
            JSONArray tools = rpc("tools/list", new JSONObject(), signedIn()).getJSONArray("tools");
            JSONArray free = new JSONArray(); allowed.clear();
            for (int i = 0; i < tools.length(); i++) {
                JSONObject t = tools.getJSONObject(i);
                String name = t.optString("name"); JSONObject meta = t.optJSONObject("_meta"), annotations = t.optJSONObject("annotations");
                String access = meta == null ? "" : meta.optString("worldmonitor/access");
                if ("get_sources".equals(name) || "get_mcp_allowance".equals(name) ||
                    ("free-account".equals(access) && annotations != null && annotations.optBoolean("readOnlyHint", false) && (name.startsWith("get_") || name.startsWith("list_")))) {
                    allowed.add(name);
                    free.put(new JSONObject().put("name", name).put("description", t.optString("description")).put("inputSchema", t.optJSONObject("inputSchema")).put("access", access));
                }
            }
            return new JSObject().put("tools", free).put("connected", signedIn());
        });
    }
    @PluginMethod public void query(PluginCall call) {
        submit(call, () -> {
            String name = call.getString("name", "");
            if (!allowed.contains(name)) throw new SafeError("Choose a read-only free tool from the catalog.");
            boolean auth = !"get_sources".equals(name);
            if (auth && !signedIn()) throw new SafeError("Sign in with a free account first.");
            String args = call.getString("args", "{}");
            if (args.length() > 16000) throw new SafeError("Arguments exceed size limit.");
            JSONObject result = rpc("tools/call", new JSONObject().put("name", name).put("arguments", new JSONObject(args)), auth);
            // Text and structured data only, never embed server-provided UI/HTML.
            return new JSObject().put("result", result);
        });
    }
}
