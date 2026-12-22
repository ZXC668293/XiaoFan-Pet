import QtQuick
import "petmask"

// Keeps the overlay window's input region limited to the current pet shape.
// An empty region is never pushed to QWindow: on Wayland an empty mask clears
// the input region and makes the whole fullscreen window swallow clicks.
Item {
    id: binder
    property var targetWindow: null
    property bool safeReady: false
    property bool hasMask: false
    property var rectList: []

    // Start with a 1x1 input region so the overlay window can be mapped and
    // render the page without ever exposing a fullscreen input area.
    WindowMask {
        id: maskObj
        window: binder.targetWindow
        rects: [Qt.rect(0, 0, 1, 1)]
    }

    function attach(w) {
        targetWindow = w;
        maskObj.rects = [Qt.rect(0, 0, 1, 1)];
        safeReady = true;
    }

    function setMask(payload) {
        var out = [];
        try {
            var d = JSON.parse(payload);
            if (d.modal) {
                var w = Math.ceil(d.width || 0);
                var h = Math.ceil(d.height || 0);
                if (w > 0 && h > 0)
                    out = [Qt.rect(0, 0, w, h)];
            } else {
                var src = d.rects || [];
                for (var i = 0; i < src.length; i++) {
                    var r = src[i];
                    if (r && r.length >= 4 && r[2] > 0 && r[3] > 0)
                        out.push(Qt.rect(r[0], r[1], r[2], r[3]));
                }
            }
        } catch (e) {
            out = [];
        }
        if (out.length === 0)
            return false;
        rectList = out;
        maskObj.rects = out;
        hasMask = true;
        return true;
    }
}
