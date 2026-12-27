import QtQuick
import QtQuick.Window as QW
import "layershell" as LayerShell

// Menu surface in its own LayerOverlay window so it stays above normal
// windows even when the pet is moved or another app gains focus.
QW.Window {
    id: win

    property int petSize: 254
    property bool dialogues: true
    property bool react: true
    property int strollMode: 0
    property real menuX: 0
    property real menuY: 0

    signal actRequested(string key)
    signal modeRequested(string mode)
    signal dialoguesToggleRequested(bool value)
    signal reactToggleRequested(bool value)
    signal sizeRequested(int size)
    signal pickRequested()
    signal homeRequested()
    signal turnRequested()
    signal inviteRequested()
    signal configureRequested()

    width: 310
    height: Math.min(620, Math.max(240, (Screen.desktopAvailableHeight > 0 ? Screen.desktopAvailableHeight : Screen.height) - 24))
    visible: false
    color: "transparent"
    flags: Qt.FramelessWindowHint
    title: "小梵桌宠 · 菜单"

    LayerShell.Window.scope: "xiaofan-pet-menu"
    LayerShell.Window.layer: LayerShell.Window.LayerOverlay
    LayerShell.Window.anchors: LayerShell.Window.AnchorTop | LayerShell.Window.AnchorLeft
    LayerShell.Window.margins.left: menuX
    LayerShell.Window.margins.top: menuY
    LayerShell.Window.margins.right: 0
    LayerShell.Window.margins.bottom: 0
    LayerShell.Window.exclusionZone: -1
    LayerShell.Window.keyboardInteractivity: LayerShell.Window.KeyboardInteractivityOnDemand

    PetMenu {
        anchors.fill: parent
        petSize: win.petSize
        dialogues: win.dialogues
        react: win.react
        strollMode: win.strollMode
        onActRequested: function (key) { win.actRequested(key); win.closeMenu(); }
        onModeRequested: function (mode) { win.modeRequested(mode); win.closeMenu(); }
        onDialoguesToggleRequested: function (value) { win.dialoguesToggleRequested(value); }
        onReactToggleRequested: function (value) { win.reactToggleRequested(value); }
        onSizeRequested: function (size) { win.sizeRequested(size); win.closeMenu(); }
        onPickRequested: function () { win.pickRequested(); win.closeMenu(); }
        onHomeRequested: function () { win.homeRequested(); win.closeMenu(); }
        onTurnRequested: function () { win.turnRequested(); win.closeMenu(); }
        onInviteRequested: function () { win.inviteRequested(); win.closeMenu(); }
        onConfigureRequested: function () { win.configureRequested(); win.closeMenu(); }
        onDismissRequested: win.closeMenu()
    }

    function toggleAt(px, py) {
        if (visible) {
            closeMenu();
            return;
        }
        openAt(px, py);
    }

    function openAt(px, py) {
        var sw = Screen.width;
        var sh = Screen.desktopAvailableHeight > 0 && Screen.desktopAvailableHeight < Screen.height
            ? Screen.desktopAvailableHeight : Screen.height - 44;
        var gx = Math.max(0, Math.min(px - width / 2, Math.max(0, sw - width)));
        var gy = py + 12;
        if (gy + height > sh)
            gy = Math.max(0, py - height - 12);
        gy = Math.max(0, Math.min(gy, Math.max(0, sh - height)));
        menuX = Math.round(gx);
        menuY = Math.round(gy);
        visible = true;
    }

    function closeMenu() {
        visible = false;
    }

    Component.onDestruction: visible = false
}
