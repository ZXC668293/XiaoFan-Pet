import QtQuick
import "petmask"

// Keeps the overlay window's input region limited to the current pet shape.
Item {
    id: binder
    property var targetWindow: null
    property bool maskReady: false
    property var rectList: []

    WindowMask {
        id: mask
        window: binder.targetWindow
        rects: binder.rectList
        Component.onCompleted: binder.maskReady = true
    }

    function setMask(payload) {
        try {
            var d = JSON.parse(payload);
            if (d.modal) {
                rectList = [Qt.rect(0, 0, Math.ceil(d.width || 0), Math.ceil(d.height || 0))];
            } else {
                var out = [];
                var src = d.rects || [];
                for (var i = 0; i < src.length; i++) {
                    var r = src[i];
                    if (r && r.length >= 4 && r[2] > 0 && r[3] > 0)
                        out.push(Qt.rect(r[0], r[1], r[2], r[3]));
                }
                rectList = out;
            }
        } catch (e) {
            rectList = [];
        }
    }
}
