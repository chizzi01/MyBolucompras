package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.telecom.TelecomManager;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.text.Collator;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TreeMap;

/** Lista de apps instaladas para agregar una. */
public class ElegirAppActivity extends Activity {

    private final List<String[]> todas = new ArrayList<>();
    private final List<String[]> visibles = new ArrayList<>();
    private final BaseAdapter adaptador = new Adaptador();

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        cargar();

        LinearLayout raiz = Estilo.columna(this);
        raiz.setFitsSystemWindows(true);
        LinearLayout arriba = Estilo.columna(this);
        int m = Estilo.dp(this, 20);
        arriba.setPadding(m, m, m, m / 2);
        arriba.addView(Estilo.barra(this, "Elegí una app"));
        arriba.addView(Estilo.texto(this, "Tocá la que querés limitar. Después elegís los "
                + "minutos.", 15, Estilo.TENUE), Estilo.ancho(this, 12));
        EditText buscar = new EditText(this);
        buscar.setHint("Buscar por nombre");
        buscar.setSingleLine();
        buscar.setHintTextColor(Estilo.TENUE);
        Estilo.pintar(buscar, Estilo.TARJETA, Estilo.BORDE, Estilo.TEXTO, 18);
        buscar.setPadding(m, m * 3 / 4, m, m * 3 / 4);
        buscar.setCompoundDrawablesRelative(
                Estilo.icono(this, R.drawable.ic_buscar, Estilo.TENUE, 22), null, null, null);
        buscar.setCompoundDrawablePadding(m / 2);
        buscar.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int n, int d) {}
            @Override public void onTextChanged(CharSequence s, int a, int n, int d) {}
            @Override public void afterTextChanged(Editable s) {
                filtrar(s.toString());
            }
        });
        arriba.addView(buscar, Estilo.ancho(this, 14));
        raiz.addView(arriba);

        ListView lista = new ListView(this);
        lista.setDivider(null);
        lista.setAdapter(adaptador);
        lista.setOnItemClickListener((l, v, i, id) -> {
            String paquete = visibles.get(i)[0];
            if (new Ajustes(this).bloqueoTotal(paquete)) {
                Candado.pedir(this, "Hoy " + visibles.get(i)[1] + " está bloqueada entera. "
                        + "¿Permitir entrar con puzzle?", () -> agregar(paquete));
            } else {
                agregar(paquete);
            }
        });
        raiz.addView(lista, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        TextView vacia = Estilo.texto(this, "No hay ninguna app con ese nombre, o ya tiene límite.",
                15, Estilo.TENUE);
        vacia.setGravity(Gravity.CENTER);
        vacia.setPadding(m, m, m, m);
        raiz.addView(vacia);
        lista.setEmptyView(vacia);
        setContentView(raiz);
    }

    private void agregar(String paquete) {
        Ajustes ajustes = new Ajustes(this);
        if (!ajustes.apps().containsKey(paquete)) ajustes.guardarApp(paquete, new AppElegida());
        startActivity(ConfigAppActivity.abrir(this, paquete));
        finish();
    }

    private void cargar() {
        PackageManager pm = getPackageManager();
        // Nunca Ajustes ni el teléfono: hacen falta para desactivar esto o ante una emergencia.
        String telefono = getSystemService(TelecomManager.class).getDefaultDialerPackage();
        Set<String> yaElegidas = new Ajustes(this).apps().keySet();
        TreeMap<String, String[]> orden = new TreeMap<>(Collator.getInstance());
        for (ResolveInfo r : pm.queryIntentActivities(
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
            String p = r.activityInfo.packageName;
            if (p.equals(getPackageName()) || p.equals("com.android.settings")
                    || p.equals(telefono) || yaElegidas.contains(p)) continue;
            String nombre = nombreDe(pm, p);
            orden.put(nombre + " " + p, new String[]{p, nombre});
        }
        todas.addAll(orden.values());
        visibles.addAll(todas);
    }

    private void filtrar(String texto) {
        visibles.clear();
        for (String[] a : todas) {
            if (simple(a[1]).contains(simple(texto))) visibles.add(a);
        }
        adaptador.notifyDataSetChanged();
    }

    private static String simple(String s) {
        return Normalizer.normalize(s.trim(), Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    static String nombreDe(PackageManager pm, String paquete) {
        try {
            return pm.getApplicationLabel(pm.getApplicationInfo(paquete, 0)).toString();
        } catch (PackageManager.NameNotFoundException e) {
            return paquete;
        }
    }

    private final class Adaptador extends BaseAdapter {
        @Override public int getCount() { return visibles.size(); }
        @Override public Object getItem(int i) { return visibles.get(i); }
        @Override public long getItemId(int i) { return i; }

        @Override
        public View getView(int i, View v, ViewGroup padre) {
            LinearLayout fila = v != null ? (LinearLayout) v
                    : Estilo.filaApp(ElegirAppActivity.this);
            String[] a = visibles.get(i);
            Estilo.llenarFilaApp(fila, a[0], a[1], null);
            return fila;
        }
    }
}
