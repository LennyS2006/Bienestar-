package com.barroybrasa.juego;

import android.content.pm.PackageInfo;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsCompat.Type;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Lo más que dura la portada, en milisegundos, si el juego no llega a dibujar. */
    private static final long PORTADA = 4000;
    /** Cuánto se dejan a la vista las barras del teléfono, en milisegundos, antes de volver a esconderlas. */
    private static final long BARRAS = 2500;

    private volatile boolean dibuja = false;
    /** Si el teléfono las dejó puestas pero ya las da por escondidas, pedirle solo eso no hace nada: primero se muestran. */
    private final Runnable esconder = () -> {
        if (!hasWindowFocus()) return;
        barras().show(Type.systemBars());
        pantallaCompleta();
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen portada = SplashScreen.installSplashScreen(this);
        registerPlugin(Portada.class);
        super.onCreate(savedInstanceState);
        // la portada espera al juego, pero se va por reloj aunque el juego no avise
        long hasta = SystemClock.uptimeMillis() + PORTADA;
        portada.setKeepOnScreenCondition(() -> !dibuja && SystemClock.uptimeMillis() < hasta);
        // sin WebView, o con uno viejo, no hay juego que avise: enseguida se lee qué hacer
        if (getBridge() == null || !getBridge().isMinimumWebViewInstalled()) quitarPortada();
        bordes();
        EdgeToEdge.enable(this);
        pantallaCompleta();
    }

    void quitarPortada() {
        dibuja = true;
    }

    @Override
    public void onWindowFocusChanged(boolean tieneFoco) {
        super.onWindowFocusChanged(tieneFoco);
        if (!tieneFoco) return;
        pantallaCompleta();
        ViewCompat.requestApplyInsets(getWindow().getDecorView()); // y `bordes` mira si se fueron
    }

    private WindowInsetsControllerCompat barras() {
        return WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    }

    /** Esconde las barras del teléfono. Al deslizar para mirar las notificaciones pasan por encima y se van solas. */
    private void pantallaCompleta() {
        barras().setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        barras().hide(Type.systemBars());
    }

    /**
     * Al juego solo le importan la cámara y el teclado. Las barras del teléfono no cuentan: si después de mirar las
     * notificaciones quedan puestas, nada se corre de su lugar, y al rato se vuelven a esconder.
     */
    private void bordes() {
        // desde la versión 140 la página sabe dónde está la cámara; antes hay que achicarla
        boolean sabe = versionDelNavegador() >= 140;
        ViewCompat.setOnApplyWindowInsetsListener(getWindow().getDecorView(), (v, i) -> {
            Insets camara = i.getInsets(Type.displayCutout());
            boolean teclado = i.isVisible(Type.ime());
            int alto = i.getInsets(Type.ime()).bottom;
            if (sabe) v.setPadding(0, 0, 0, teclado ? alto : 0);
            else v.setPadding(camara.left, camara.top, camara.right, teclado ? alto : camara.bottom);
            v.removeCallbacks(esconder);
            if (!teclado && (i.isVisible(Type.statusBars()) || i.isVisible(Type.navigationBars()))) v.postDelayed(esconder, BARRAS);
            Insets pagina = sabe ? Insets.of(camara.left, camara.top, camara.right, teclado ? 0 : camara.bottom) : Insets.NONE;
            return new WindowInsetsCompat.Builder(i).setInsets(Type.systemBars() | Type.displayCutout(), pagina).build();
        });
    }

    private static int versionDelNavegador() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        try {
            return p == null || p.versionName == null ? 0 : Integer.parseInt(p.versionName.split("\\.")[0]);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
