import QtQuick
import QtQuick.Window as QW

// X11 overlay: a fullscreen transparent always-on-top tool window whose input
// region is masked to the current silhouette. Wayland uses LayerPetWindow.
QW.Window {
    id: win

    property int petSize: 254
    property bool dialogues: true
    property bool react: true
    property int strollMode: 0
    readonly property bool overlayReady: maskLoader.status === Loader.Ready && maskLoader.item !== null
    property string pendingMask: ""

    signal modeRequested(string mode)
    signal dialoguesToggleRequested(bool value)
    signal reactToggleRequested(bool value)
    signal sizeRequested(int size)
    signal configureRequested()

    x: 0
    y: 0
    visible: overlayReady
    color: "transparent"
    flags: Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool
    title: "小梵桌宠"
    width: Screen.width
    height: Screen.height

    PetView {
        id: pet
        anchors.fill: parent
        petSize: win.petSize
        dialogues: win.dialogues
        react: win.react
        strollMode: win.strollMode
        areaWidth: Screen.desktopAvailableWidth > 0 ? Math.min(Screen.desktopAvailableWidth, Screen.width) : Screen.width
        areaHeight: {
            var avail = Screen.desktopAvailableHeight;
            if (avail <= 0 || avail >= Screen.height)
                avail = Math.max(1, Screen.height - 44);
            return Math.min(avail, Screen.height);
        }
        onMaskUpdated: function (payload) {
            if (maskLoader.item) {
                maskLoader.item.setMask(payload);
            } else {
                win.pendingMask = payload;
            }
        }
        onMenuRequested: function (x, y) { menu.toggleAt(x, y); }
        onPickRequested: picker.visible = true
    }

    Loader {
        id: maskLoader
        source: "MaskBinder.qml"
        onLoaded: {
            item.targetWindow = win;
            if (win.pendingMask.length > 0)
                item.setMask(win.pendingMask);
        }
    }

    PlainMenuWindow {
        id: menu
        petSize: win.petSize
        dialogues: win.dialogues
        react: win.react
        strollMode: win.strollMode
        onActRequested: function (key) { pet.act(key); }
        onModeRequested: function (mode) { win.modeRequested(mode); }
        onDialoguesToggleRequested: function (value) { win.dialoguesToggleRequested(value); }
        onReactToggleRequested: function (value) { win.reactToggleRequested(value); }
        onSizeRequested: function (size) { win.sizeRequested(size); }
        onPickRequested: picker.visible = true
        onHomeRequested: pet.home()
        onTurnRequested: pet.turnNow()
        onInviteRequested: pet.invite()
        onConfigureRequested: win.configureRequested()
    }

    PlainPickerWindow {
        id: picker
        onPicked: function (x, y) { pet.go(x, y); }
    }

    onVisibleChanged: if (!visible) menu.closeMenu()

    Component.onDestruction: {
        visible = false;
        menu.closeMenu();
    }
}
