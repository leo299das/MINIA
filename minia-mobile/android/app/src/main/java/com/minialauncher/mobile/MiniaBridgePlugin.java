package com.minialauncher.mobile;

import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "MiniaBridge")
public class MiniaBridgePlugin extends Plugin {

    private File getInstanceDir(String profileId) {
        String safeId = (profileId == null || profileId.trim().isEmpty())
            ? "default"
            : profileId.replaceAll("[^a-zA-Z0-9._-]", "_");
        File root = new File(getContext().getExternalFilesDir(null), "MINIA/instances/" + safeId);
        if (!root.exists()) {
            root.mkdirs();
        }
        new File(root, "mods").mkdirs();
        new File(root, "resourcepacks").mkdirs();
        new File(root, "shaderpacks").mkdirs();
        new File(root, "versions").mkdirs();
        return root;
    }

    @PluginMethod
    public void getDeviceStats(PluginCall call) {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo memInfo = new ActivityManager.MemoryInfo();
        if (am != null) {
            am.getMemoryInfo(memInfo);
        }
        long totalRamMB = memInfo.totalMem / (1024L * 1024L);
        long availRamMB = memInfo.availMem / (1024L * 1024L);
        String abi = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "arm64-v8a";
        File miniaRoot = new File(getContext().getExternalFilesDir(null), "MINIA");

        JSObject ret = new JSObject();
        ret.put("native", true);
        ret.put("totalRamMB", totalRamMB);
        ret.put("availRamMB", availRamMB);
        ret.put("abi", abi);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("model", Build.MANUFACTURER + " " + Build.MODEL);
        ret.put("storagePath", miniaRoot.getAbsolutePath());
        call.resolve(ret);
    }

    @PluginMethod
    public void writeInstanceConfigs(PluginCall call) {
        String profileId = call.getString("profileId", "default");
        String optionsTxt = call.getString("optionsTxt", "");
        String clientConfigTxt = call.getString("clientConfigTxt", "");
        String instanceMetaJson = call.getString("instanceMetaJson", "{}");
        String serversTxt = call.getString("serversTxt", "");

        try {
            File baseDir = getInstanceDir(profileId);
            writeString(new File(baseDir, "options.txt"), optionsTxt);
            writeString(new File(baseDir, "minia-client.cfg"), clientConfigTxt);
            writeString(new File(baseDir, "minia-profile.json"), instanceMetaJson);
            if (serversTxt != null && !serversTxt.isEmpty()) {
                writeString(new File(baseDir, "servers.txt"), serversTxt);
            }

            JSObject ret = new JSObject();
            ret.put("savedNative", true);
            ret.put("path", baseDir.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to write MINIA instance configs: " + e.getMessage());
        }
    }

    @PluginMethod
    public void prepareInstance(PluginCall call) {
        String profileId = call.getString("profileId", "default");
        String versionId = call.getString("versionId", "1.20.4");
        String versionJson = call.getString("versionJson", "");
        String clientJarUrl = call.getString("clientJarUrl", "");

        try {
            String safeId = (profileId == null || profileId.trim().isEmpty())
                ? "default"
                : profileId.replaceAll("[^a-zA-Z0-9._-]", "_");
            String safeVer = versionId.replaceAll("[^a-zA-Z0-9._-]", "_");
            File baseDir = getInstanceDir(profileId);
            File verDir = new File(baseDir, "versions/" + safeVer);
            if (!verDir.exists()) {
                verDir.mkdirs();
            }
            if (versionJson != null && !versionJson.isEmpty()) {
                writeString(new File(verDir, versionId + ".json"), versionJson);
            }

            boolean queuedDownload = false;
            if (clientJarUrl != null && !clientJarUrl.isEmpty()) {
                File jarFile = new File(verDir, versionId + ".jar");
                if (!jarFile.exists()) {
                    DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        DownloadManager.Request req = new DownloadManager.Request(Uri.parse(clientJarUrl));
                        req.setTitle("MINIA Engine: " + versionId);
                        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
                        req.setDestinationInExternalFilesDir(getContext(), "MINIA/instances/" + safeId + "/versions/" + safeVer, versionId + ".jar");
                        dm.enqueue(req);
                        queuedDownload = true;
                    }
                }
            }

            JSObject ret = new JSObject();
            ret.put("prepared", true);
            ret.put("path", baseDir.getAbsolutePath());
            ret.put("queuedClientJar", queuedDownload);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to prepare MINIA instance: " + e.getMessage());
        }
    }

    @PluginMethod
    public void listInstanceFiles(PluginCall call) {
        String profileId = call.getString("profileId", "default");
        File baseDir = getInstanceDir(profileId);
        JSArray files = new JSArray();
        String[] folders = new String[] { "mods", "resourcepacks", "shaderpacks" };

        for (String folder : folders) {
            File dir = new File(baseDir, folder);
            File[] items = dir.listFiles();
            if (items != null) {
                for (File f : items) {
                    if (f.isFile()) {
                        JSObject item = new JSObject();
                        item.put("folder", folder);
                        item.put("name", f.getName());
                        item.put("size", f.length());
                        files.put(item);
                    }
                }
            }
        }

        JSObject ret = new JSObject();
        ret.put("path", baseDir.getAbsolutePath());
        ret.put("files", files);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadFile(PluginCall call) {
        String url = call.getString("url", "");
        String filename = call.getString("filename", "download.bin");
        String subdir = call.getString("subdir", "mods");
        String profileId = call.getString("profileId", "default");

        if (url == null || url.isEmpty()) {
            call.reject("Download URL is required");
            return;
        }
        try {
            String safeId = (profileId == null || profileId.trim().isEmpty())
                ? "default"
                : profileId.replaceAll("[^a-zA-Z0-9._-]", "_");
            File baseDir = getInstanceDir(profileId);
            File targetDir = new File(baseDir, subdir);
            if (!targetDir.exists()) {
                targetDir.mkdirs();
            }
            String cleanName = filename.replaceAll("[/\\\\]", "_");
            File outFile = new File(targetDir, cleanName);
            DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle("MINIA: " + filename);
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalFilesDir(getContext(), "MINIA/instances/" + safeId + "/" + subdir, cleanName);
            if (dm != null) {
                dm.enqueue(req);
            }
            JSObject ret = new JSObject();
            ret.put("downloaded", true);
            ret.put("path", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Download failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void launchEngine(PluginCall call) {
        String edition = call.getString("edition", "native");
        String profileId = call.getString("profileId", "default");
        String profileName = call.getString("profileName", "MINIA Engine");
        String version = call.getString("version", "26.3");
        int ramMB = call.getInt("ramMB", 1024);
        String renderer = call.getString("renderer", "gl4es");
        String username = call.getString("username", "MiniaMobile");
        String serverAddress = call.getString("serverAddress", "play.minemc.sbs");

        File baseDir = getInstanceDir(profileId);
        boolean hasOptions = new File(baseDir, "options.txt").exists();
        boolean hasClientCfg = new File(baseDir, "minia-client.cfg").exists();

        PackageManager pm = getContext().getPackageManager();
        String[] localRuntimes = !"rust".equals(edition)
            ? new String[] {
                "git.artdeell.mojo.pub",
                "git.artdeell.mojo",
                "git.artdeell.mojo.debug",
                "org.angelauramc.amethyst",
                "net.kdt.pojavlaunch",
                "net.kdt.pojavlaunch.debug",
                "com.mojang.minecraftpe"
            }
            : new String[] {};
        for (String pkg : localRuntimes) {
            Intent launchIntent = pm.getLaunchIntentForPackage(pkg);
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                launchIntent.putExtra("minia_username", username);
                launchIntent.putExtra("minia_server", serverAddress);
                getContext().startActivity(launchIntent);

                JSObject launchedObj = new JSObject();
                launchedObj.put("launched", true);
                launchedObj.put("mode", "android-installed-runtime");
                launchedObj.put("package", pkg);
                launchedObj.put("instancePath", baseDir.getAbsolutePath());
                launchedObj.put("configsReady", hasOptions && hasClientCfg);
                call.resolve(launchedObj);
                return;
            }
        }

        JSObject session = new JSObject();
        session.put("launched", false);
        session.put("reason", "no-native-runtime");
        session.put("edition", edition);
        session.put("profileId", profileId);
        session.put("profileName", profileName);
        session.put("version", version);
        session.put("ramMB", ramMB);
        session.put("renderer", renderer);
        session.put("username", username);
        session.put("serverAddress", serverAddress);
        session.put("instancePath", baseDir.getAbsolutePath());
        session.put("configsReady", hasOptions && hasClientCfg);
        call.resolve(session);
    }

    private void writeString(File file, String content) throws Exception {
        try (FileOutputStream fos = new FileOutputStream(file)) {
            fos.write((content == null ? "" : content).getBytes(StandardCharsets.UTF_8));
        }
    }
}
