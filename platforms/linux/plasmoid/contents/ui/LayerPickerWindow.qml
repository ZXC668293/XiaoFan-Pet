import QtQuick
import QtQuick.Window as QW
import "layershell" as LayerShell

// Fullscreen layer overlay used to choose a walking destination.
QW.Window {
    id: win

    signal picked(real x, real y)
    signal cancelled()

    width: Screen.width
    height: Screen.height
    visible: false
    color: "#1a120e20"
    flags: Qt.FramelessWindowHint
    title: "小梵桌宠 · 选择落脚点"

    LayerShell.Window.scope: "xiaofan-pet-picker"
    LayerShell.Window.layer: LayerShell.Window.LayerOverlay
    LayerShell.Window.anchors: LayerShell.Window.AnchorTop | LayerShell.Window.AnchorLeft
    LayerShell.Window.margins.left: 0
    LayerShell.Window.margins.top: 0
    LayerShell.Window.margins.right: 0
    LayerShell.Window.margins.bottom: 0
    LayerShell.Window.exclusionZone: -1
    LayerShell.Window.keyboardInteractivity: LayerShell.Window.KeyboardInteractivityOnDemand

    Rectangle {
        anchors.horizontalCenter: parent.horizontalCenter
        y: 26
        width: tip.implicitWidth + 28
        height: 36
        radius: 18
        color: "#f4ffffff"
        border.color: "#d8a7bc"
        Text {
            id: tip
            anchors.centerIn: parent
            text: "点击屏幕选择落脚点 · Esc 取消"
            color: "#45273e"
            font.pixelSize: 14
        }
    }

    MouseArea {
        anchors.fill: parent
        cursorShape: Qt.CrossCursor
        acceptedButtons: Qt.LeftButton | Qt.RightButton
        onClicked: function (mouse) {
            if (mouse.button === Qt.RightButton) {
                win.visible = false;
                win.cancelled();
                return;
            }
            var gx = mouse.x;
            var gy = mouse.y;
            win.visible = false;
            win.picked(gx, gy);
        }
    }

    Shortcut {
        sequences: ["Escape"]
        onActivated: {
            win.visible = false;
            win.cancelled();
        }
    }

    onVisibleChanged: if (visible) {
        requestActivate();
    }
}
