package com.chizzi.bloqueoreels;

import android.view.accessibility.AccessibilityNodeInfo;

import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.annotation.RealObject;
import org.robolectric.shadows.ShadowAccessibilityNodeInfo;

import java.util.ArrayList;
import java.util.List;

/** En un celular la búsqueda por id la resuelve el sistema; Robolectric no la simula. */
@Implements(AccessibilityNodeInfo.class)
public class NodoFalso extends ShadowAccessibilityNodeInfo {

    @RealObject private AccessibilityNodeInfo real;

    @Implementation
    protected List<AccessibilityNodeInfo> findAccessibilityNodeInfosByViewId(String id) {
        List<AccessibilityNodeInfo> encontrados = new ArrayList<>();
        if (id.equals(real.getViewIdResourceName())) encontrados.add(real);
        for (int i = 0; i < real.getChildCount(); i++) {
            encontrados.addAll(real.getChild(i).findAccessibilityNodeInfosByViewId(id));
        }
        return encontrados;
    }
}
