import QtQuick
import QtQuick.Layouts
import QtQuick.Window as QW
import org.kde.plasma.plasmoid

PlasmoidItem {
    id: root

    Plasmoid.backgroundHints: "NoBackground"
    preferredRepresentation: fullRepresentation
    toolTipMainText: "小梵桌宠"
    toolTipSubText: root.overlayReady
        ? "右键小梵打开动作菜单 · 按住拖动决定位置"
        : "右键小梵打开动作菜单 · 桌面组件模式"

    readonly property bool waylandSession: Qt.platform.pluginName.indexOf("wayland") === 0
    readonly property int configuredSize: Plasmoid.configuration.petSize
    readonly property bool configuredDialogues: Plasmoid.configuration.dialogues
    readonly property bool configuredReact: Plasmoid.configuration.react
    readonly property int configuredMode: Plasmoid.configuration.strollMode

    property bool overlayFailed: false
    readonly property bool overlayReady: overlayLoader.status === Loader.Ready
        && overlayLoader.item !== null && overlayLoader.item.overlayReady === true
    readonly property bool widgetFallback: overlayFailed
        || overlayLoader.status === Loader.Error
        || (overlayLoader.status === Loader.Ready && !overlayReady)

    // Safety net: if the page never reports a valid mask, never keep a hidden
    // fullscreen overlay around; switch to the harmless desktop widget mode.
    Timer {
        id: overlayWatchdog
        interval: 8000
        repeat: false
        onTriggered: {
            if (overlayLoader.item && !overlayLoader.item.maskReady) {
                overlayLoader.item.suspended = true;
                root.overlayFailed = true;
            }
        }
    }

    function modeToIndex(mode) {
        if (mode === "rail")
            return 1;
        if (mode === "free")
            return 2;
        return 0;
    }

    function requestConfigure() {
        Plasmoid.internalAction("configure").trigger();
    }

    fullRepresentation: Item {
        id: container
        implicitWidth: root.widgetFallback ? 560 : 48
        implicitHeight: root.widgetFallback ? 400 : 48
        Layout.minimumWidth: root.widgetFallback ? 240 : 48
        Layout.minimumHeight: root.widgetFallback ? 180 : 48
        Layout.preferredWidth: implicitWidth
        Layout.preferredHeight: implicitHeight

        // Fullscreen Wayland layer or X11 overlay. Both files are loaded
        // dynamically so a missing layer-shell module only falls back to the
        // desktop widget instead of breaking the whole applet.
        Loader {
            id: overlayLoader
            active: true
            source: root.waylandSession ? "LayerPetWindow.qml" : "X11PetWindow.qml"
            onLoaded: {
                item.petSize = Qt.binding(function () { return root.configuredSize; });
                item.dialogues = Qt.binding(function () { return root.configuredDialogues; });
                item.react = Qt.binding(function () { return root.configuredReact; });
                item.strollMode = Qt.binding(function () { return root.configuredMode; });
                item.modeRequested.connect(function (mode) {
                    Plasmoid.configuration.strollMode = root.modeToIndex(mode);
                });
                item.dialoguesToggleRequested.connect(function (value) {
                    Plasmoid.configuration.dialogues = !!value;
                });
                item.reactToggleRequested.connect(function (value) {
                    Plasmoid.configuration.react = !!value;
                });
                item.sizeRequested.connect(function (size) {
                    Plasmoid.configuration.petSize = size;
                });
                item.configureRequested.connect(root.requestConfigure);
                overlayWatchdog.restart();
                Qt.callLater(function () {
                    if (overlayLoader.item && !overlayLoader.item.overlayReady)
                        root.overlayFailed = true;
                });
            }
            onStatusChanged: {
                if (status === Loader.Error)
                    root.overlayFailed = true;
            }
        }

        // Fallback for X11-less Wayland, missing layer-shell or missing mask
        // plugin: the same player lives inside the desktop widget.
        Loader {
            id: fallbackLoader
            anchors.fill: parent
            active: root.widgetFallback
            sourceComponent: fallbackComponent
        }

        Component {
            id: fallbackComponent

            Item {
                id: widgetRoot
                width: 560
                height: 400
                property bool menuOpen: false

                PetView {
                    id: widgetPet
                    anchors.fill: parent
                    petSize: root.configuredSize
                    dialogues: root.configuredDialogues
                    react: root.configuredReact
                    strollMode: root.configuredMode
                    onMenuRequested: function (x, y) { widgetRoot.menuOpen = true; }
                    onPickRequested: widgetRoot.menuOpen = false
                }

                Rectangle {
                    id: menuLayer
                    anchors.fill: parent
                    visible: widgetRoot.menuOpen
                    color: "#55000000"
                    radius: 8

                    MouseArea {
                        anchors.fill: parent
                        onClicked: widgetRoot.menuOpen = false
                    }

                    PetMenu {
                        anchors.right: parent.right
                        anchors.top: parent.top
                        anchors.bottom: parent.bottom
                        width: Math.min(310, parent.width)
                        allowPick: false
                        petSize: root.configuredSize
                        dialogues: root.configuredDialogues
                        react: root.configuredReact
                        strollMode: root.configuredMode
                        onActRequested: function (key) { widgetPet.act(key); widgetRoot.menuOpen = false; }
                        onModeRequested: function (mode) {
                            Plasmoid.configuration.strollMode = root.modeToIndex(mode);
                        }
                        onDialoguesToggleRequested: function (value) {
                            Plasmoid.configuration.dialogues = !!value;
                        }
                        onReactToggleRequested: function (value) {
                            Plasmoid.configuration.react = !!value;
                        }
                        onSizeRequested: function (size) {
                            Plasmoid.configuration.petSize = size;
                        }
                        onHomeRequested: { widgetPet.home(); widgetRoot.menuOpen = false; }
                        onTurnRequested: { widgetPet.turnNow(); widgetRoot.menuOpen = false; }
                        onInviteRequested: { widgetPet.invite(); widgetRoot.menuOpen = false; }
                        onConfigureRequested: { widgetRoot.menuOpen = false; root.requestConfigure(); }
                        onDismissRequested: widgetRoot.menuOpen = false
                    }
                }
            }
        }
    }

    compactRepresentation: Item {
        implicitWidth: 48
        implicitHeight: 48
        Image {
            anchors.fill: parent
            anchors.margins: 4
            source: Qt.resolvedUrl("../icons/xiaofan.png")
            fillMode: Image.PreserveAspectFit
        }
        MouseArea {
            anchors.fill: parent
            onClicked: root.expanded = !root.expanded
        }
    }
}
