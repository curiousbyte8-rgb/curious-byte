package com.curiousbyte.desk;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String PREFS_NAME = "curious_byte_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String DEFAULT_SERVER_URL = "http://10.250.85.241:8088";

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout serverPanel;
    private EditText urlInput;
    private TextView errorBanner;
    private TextView hostSubtitle;
    private FrameLayout fullscreenContainer;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    private String activeServerUrl;
    private boolean hadMainFrameError = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        activeServerUrl = prefs.getString(KEY_SERVER_URL, DEFAULT_SERVER_URL);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#09090B"));

        root.addView(buildTopBar());

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(3)));
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);
        root.addView(progressBar);

        serverPanel = buildServerPanel();
        serverPanel.setVisibility(View.GONE);
        root.addView(serverPanel);

        FrameLayout contentFrame = new FrameLayout(this);
        contentFrame.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1.0f));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#09090B"));
        configureWebView();
        contentFrame.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        fullscreenContainer = new FrameLayout(this);
        fullscreenContainer.setBackgroundColor(Color.BLACK);
        fullscreenContainer.setVisibility(View.GONE);
        contentFrame.addView(fullscreenContainer, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        root.addView(contentFrame);
        setContentView(root);

        loadServer(activeServerUrl);
    }

    private LinearLayout buildTopBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(Color.parseColor("#111113"));
        bar.setPadding(dp(12), dp(8), dp(12), dp(8));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        LinearLayout.LayoutParams logoLp = new LinearLayout.LayoutParams(dp(28), dp(28));
        logoLp.rightMargin = dp(10);
        logo.setLayoutParams(logoLp);
        bar.addView(logo);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.0f));

        TextView title = new TextView(this);
        title.setText("Curious Byte");
        title.setTextColor(Color.parseColor("#FAFAFA"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(title);

        hostSubtitle = new TextView(this);
        hostSubtitle.setText(activeServerUrl);
        hostSubtitle.setTextColor(Color.parseColor("#A1A1AA"));
        hostSubtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        hostSubtitle.setSingleLine(true);
        titleCol.addView(hostSubtitle);

        bar.addView(titleCol);

        Button btnServer = makeBarButton("Server");
        btnServer.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                toggleServerPanel();
            }
        });
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(32));
        sLp.rightMargin = dp(6);
        bar.addView(btnServer, sLp);

        Button btnReload = makeBarButton("Reload");
        btnReload.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                loadServer(activeServerUrl);
            }
        });
        bar.addView(btnReload, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(32)));

        return bar;
    }

    private LinearLayout buildServerPanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackgroundColor(Color.parseColor("#18181B"));
        panel.setPadding(dp(16), dp(14), dp(16), dp(14));

        TextView heading = new TextView(this);
        heading.setText("Server Connection");
        heading.setTextColor(Color.parseColor("#FAFAFA"));
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        panel.addView(heading);

        TextView help = new TextView(this);
        help.setText("Masukkan alamat server Curious Byte (IP Wi-Fi PC atau URL HTTPS hosting):");
        help.setTextColor(Color.parseColor("#A1A1AA"));
        help.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        LinearLayout.LayoutParams helpLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        helpLp.topMargin = dp(4);
        helpLp.bottomMargin = dp(10);
        panel.addView(help, helpLp);

        errorBanner = new TextView(this);
        errorBanner.setTextColor(Color.parseColor("#FCA5A5"));
        errorBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        errorBanner.setVisibility(View.GONE);
        LinearLayout.LayoutParams errLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        errLp.bottomMargin = dp(8);
        panel.addView(errorBanner, errLp);

        urlInput = new EditText(this);
        urlInput.setText(activeServerUrl);
        urlInput.setHint("http://192.168.1.10:8088");
        urlInput.setHintTextColor(Color.parseColor("#71717A"));
        urlInput.setTextColor(Color.parseColor("#FAFAFA"));
        urlInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        urlInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        urlInput.setSingleLine(true);
        urlInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        GradientDrawable inputBg = new GradientDrawable();
        inputBg.setColor(Color.parseColor("#09090B"));
        inputBg.setStroke(dp(1), Color.parseColor("#3F3F46"));
        inputBg.setCornerRadius(dp(8));
        urlInput.setBackground(inputBg);
        panel.addView(urlInput);

        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.END);
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rowLp.topMargin = dp(10);

        Button btnClose = makeBarButton("Close");
        btnClose.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                serverPanel.setVisibility(View.GONE);
            }
        });
        LinearLayout.LayoutParams closeLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(36));
        closeLp.rightMargin = dp(8);
        btnRow.addView(btnClose, closeLp);

        Button btnConnect = new Button(this);
        btnConnect.setText("Connect");
        btnConnect.setAllCaps(false);
        btnConnect.setTextColor(Color.parseColor("#09090B"));
        btnConnect.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        btnConnect.setTypeface(Typeface.DEFAULT_BOLD);
        btnConnect.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable primaryBg = new GradientDrawable();
        primaryBg.setColor(Color.parseColor("#FAFAFA"));
        primaryBg.setCornerRadius(dp(8));
        btnConnect.setBackground(primaryBg);
        btnConnect.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String raw = urlInput.getText().toString().trim();
                if (raw.isEmpty()) {
                    Toast.makeText(MainActivity.this, "Masukkan URL server", Toast.LENGTH_SHORT).show();
                    return;
                }
                if (!raw.startsWith("http://") && !raw.startsWith("https://")) {
                    raw = "http://" + raw;
                }
                if (raw.endsWith("/")) {
                    raw = raw.substring(0, raw.length() - 1);
                }
                activeServerUrl = raw;
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                        .edit()
                        .putString(KEY_SERVER_URL, activeServerUrl)
                        .apply();
                urlInput.setText(activeServerUrl);
                hostSubtitle.setText(activeServerUrl);
                loadServer(activeServerUrl);
            }
        });
        btnRow.addView(btnConnect, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(36)));

        panel.addView(btnRow, rowLp);
        return panel;
    }

    private Button makeBarButton(String label) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.parseColor("#FAFAFA"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        b.setPadding(dp(12), 0, dp(12), 0);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#27272A"));
        bg.setStroke(dp(1), Color.parseColor("#3F3F46"));
        bg.setCornerRadius(dp(6));
        b.setBackground(bg);
        return b;
    }

    private void toggleServerPanel() {
        if (serverPanel.getVisibility() == View.VISIBLE) {
            serverPanel.setVisibility(View.GONE);
        } else {
            urlInput.setText(activeServerUrl);
            serverPanel.setVisibility(View.VISIBLE);
        }
    }

    private void loadServer(String url) {
        hadMainFrameError = false;
        errorBanner.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        webView.loadUrl(url);
    }

    private void configureWebView() {
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
                Uri baseUri = Uri.parse(activeServerUrl);
                String baseHost = baseUri.getHost() == null ? "" : baseUri.getHost().toLowerCase();
                if (host.equals(baseHost) || host.equals("127.0.0.1") || host.equals("localhost")) {
                    return false;
                }
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                if (!hadMainFrameError) {
                    serverPanel.setVisibility(View.GONE);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    hadMainFrameError = true;
                    webView.setVisibility(View.GONE);
                    serverPanel.setVisibility(View.VISIBLE);
                    String desc = error != null && error.getDescription() != null
                            ? error.getDescription().toString()
                            : "Connection failed";
                    errorBanner.setText("Tidak dapat terhubung ke " + activeServerUrl + " (" + desc
                            + "). Pastikan server PC menyala dengan --host 0.0.0.0 di Wi-Fi yang sama, atau masukkan URL hosting Anda.");
                    errorBanner.setVisibility(View.VISIBLE);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                } else {
                    progressBar.setVisibility(View.GONE);
                }
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = view;
                customViewCallback = callback;
                fullscreenContainer.addView(customView);
                fullscreenContainer.setVisibility(View.VISIBLE);
            }

            @Override
            public void onHideCustomView() {
                hideFullscreenView();
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                try {
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    req.setMimeType(mimetype);
                    String filename = URLUtil.guessFileName(url, contentDisposition, mimetype);
                    req.setTitle(filename);
                    req.setDescription("Downloading from Curious Byte");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                    DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(req);
                        Toast.makeText(MainActivity.this, "Mengunduh " + filename, Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                }
            }
        });
    }

    private void hideFullscreenView() {
        if (customView == null) return;
        fullscreenContainer.setVisibility(View.GONE);
        fullscreenContainer.removeView(customView);
        customView = null;
        if (customViewCallback != null) {
            customViewCallback.onCustomViewHidden();
            customViewCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            hideFullscreenView();
            return;
        }
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }
}
