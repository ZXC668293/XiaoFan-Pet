import QtQuick
import QtWebEngine
import QtWebChannel

// Shared offline player running inside QtWebEngine. All animation, hit
// testing and Chinese dialogue come from the same player.js as the desktop
// and Android shells; QML only supplies the window geometry and a menu.
WebEngineView {
    id: web

    property int petSize: 254
    property bool dialogues: true
    property bool react: true
    property int strollMode: 0
    property real areaWidth: Math.max(1, width)
    property real areaHeight: Math.max(1, height)
    property bool pageReady: false

    property bool firstConfigure: true
    property int lastSize: 0
    property real lastAreaW: 0
    property real lastAreaH: 0

    signal menuRequested(int x, int y)
    signal pickRequested()
    signal maskUpdated(string payload)

    backgroundColor: "transparent"
    url: Qt.resolvedUrl("../pet/index.html")
    webChannel: channel
    settings.playbackRequiresUserGesture: false
    settings.localContentCanAccessFileUrls: true
    settings.localContentCanAccessRemoteUrls: false
    settings.javascriptCanOpenWindows: false
    settings.pluginsEnabled: false
    settings.webGLEnabled: false

    onContextMenuRequested: function (request) {
        request.accepted = true;
    }

    WebChannel {
        id: channel
        registeredObjects: [bridge]
    }

    QtObject {
        id: bridge
        function ready() {
            web.pageReady = true;
            web.applyConfig();
        }
        function updateMask(payload) {
            web.maskUpdated(payload);
        }
        function menu(x, y) {
            web.menuRequested(x, y);
        }
        function requestPick() {
            web.pickRequested();
        }
    }

    onPetSizeChanged: applyConfig()
    onDialoguesChanged: applyConfig()
    onReactChanged: applyConfig()
    onStrollModeChanged: applyConfig()
    onAreaWidthChanged: scheduleApply()
    onAreaHeightChanged: scheduleApply()

    function scheduleApply() {
        Qt.callLater(applyConfig);
    }

    function run(code) {
        if (pageReady)
            runJavaScript(code);
    }

    function applyConfig() {
        if (!pageReady)
            return;
        var w = Math.max(120, Math.min(Number(petSize) || 254,
                                      areaWidth > 0 ? areaWidth : 254,
                                      areaHeight > 0 ? areaHeight : 254));
        var mode = ["off", "rail", "free"][strollMode] || "off";
        var layoutChanged = firstConfigure || w !== lastSize
            || Math.abs(areaWidth - lastAreaW) > 0.5
            || Math.abs(areaHeight - lastAreaH) > 0.5;
        if (layoutChanged) {
            var cfg = {
                area: { x: 0, y: 0, width: areaWidth, height: areaHeight },
                w: w,
                at: { x: areaWidth * 0.29, y: areaHeight },
                mode: mode,
                react: !!react,
                dialogues: !!dialogues
            };
            firstConfigure = false;
            lastSize = w;
            lastAreaW = areaWidth;
            lastAreaH = areaHeight;
            run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.configure("
                + JSON.stringify(cfg) + ")");
        } else {
            run("window.__FAN_PLASMA__ && (window.__FAN_PLASMA__.setDialogues("
                + (dialogues ? "true" : "false") + "), window.__FAN_PLASMA__.setReact("
                + (react ? "true" : "false") + "), window.__FAN_PLASMA__.setMode("
                + JSON.stringify(mode) + "))");
        }
    }

    function act(key) {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.act(" + JSON.stringify(String(key)) + ")");
    }

    function go(x, y) {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.go("
            + JSON.stringify({ x: x, y: y }) + ")");
    }

    function home() {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.home()");
    }

    function turnNow() {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.turnNow()");
    }

    function invite() {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.invite()");
    }

    function setMode(mode) {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.setMode(" + JSON.stringify(String(mode)) + ")");
    }

    function setDialogues(v) {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.setDialogues(" + (v ? "true" : "false") + ")");
    }

    function setReact(v) {
        run("window.__FAN_PLASMA__ && window.__FAN_PLASMA__.setReact(" + (v ? "true" : "false") + ")");
    }
}
