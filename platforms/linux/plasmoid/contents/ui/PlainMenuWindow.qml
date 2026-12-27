import QtQuick
import QtQuick.Window as QW

// Menu window for the X11 overlay.
QW.Window {
    id: win

    property int petSize: 254
    property bool dialogues: true
    property bool react: true
    property int strollMode: 0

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
    flags: Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool
    title: "小梵桌宠 · 菜单"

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
        x = Math.round(gx);
        y = Math.round(gy);
        visible = true;
        requestActivate();
    }

    function closeMenu() {
        visible = false;
    }

    Component.onDestruction: visible = false
}
