package pl.jarex.wyjazdy;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridge.class);
        rememberWidgetAction(getIntent());
        super.onCreate(savedInstanceState);
        // Tekst w aplikacji w tej samej wielkości co w przeglądarce (bez systemowego powiększenia czcionki),
        // żeby kwoty i przyciski mieściły się w jednej linii.
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                android.webkit.WebSettings ws = getBridge().getWebView().getSettings();
                ws.setTextZoom(100);
                // Bez systemowego „przyciemniania” stron (np. Samsung: tryb ciemny dla aplikacji) –
                // aplikacja ma własny ciemny motyw, a przyciemnianie robiło kolory zbyt ciemne na części telefonów.
                if (android.os.Build.VERSION.SDK_INT >= 33) ws.setAlgorithmicDarkeningAllowed(false);
                else if (android.os.Build.VERSION.SDK_INT >= 29) ws.setForceDark(android.webkit.WebSettings.FORCE_DARK_OFF);
                if (android.os.Build.VERSION.SDK_INT >= 29) getBridge().getWebView().setForceDarkAllowed(false);
            }
        } catch (Exception e) { /* pomiń */ }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        rememberWidgetAction(intent);
        super.onNewIntent(intent);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Po wyjściu z aplikacji odśwież widżety ostatnio zapisanymi danymi.
        WidgetUpdater.updateAll(this);
    }

    private void rememberWidgetAction(Intent intent) {
        if (intent == null) return;
        String add = intent.getStringExtra(WidgetUpdater.EXTRA_ADD);
        if (add != null) {
            WidgetBridge.pendingAction = add;
            intent.removeExtra(WidgetUpdater.EXTRA_ADD);
        }
    }
}
