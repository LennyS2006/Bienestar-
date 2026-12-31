package com.barroybrasa.juego;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Con esto el juego avisa que ya tiene algo para mostrar, y se va la portada del teléfono. */
@CapacitorPlugin(name = "Portada")
public class Portada extends Plugin {

    @PluginMethod
    public void quitar(PluginCall llamada) {
        ((MainActivity) getActivity()).quitarPortada();
        llamada.resolve();
    }
}
