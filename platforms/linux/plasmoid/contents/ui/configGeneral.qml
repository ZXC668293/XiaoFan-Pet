import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    property alias cfg_petSize: sizeSpin.value
    property alias cfg_dialogues: dialogCheck.checked
    property alias cfg_react: reactCheck.checked
    property alias cfg_strollMode: modeCombo.currentIndex

    Kirigami.FormLayout {
        QQC2.SpinBox {
            id: sizeSpin
            from: 160
            to: 520
            stepSize: 10
            editable: true
            Kirigami.FormData.label: "角色大小："
        }

        QQC2.ComboBox {
            id: modeCombo
            model: ["停下散步（默认）", "沿面板边散步", "桌面自由散步"]
            Kirigami.FormData.label: "散步方式："
        }

        QQC2.CheckBox {
            id: dialogCheck
            text: "显示对话气泡"
        }

        QQC2.CheckBox {
            id: reactCheck
            text: "鼠标停留时主动回应"
        }

        QQC2.Label {
            text: "右键小梵打开动作菜单，拖动她可以换个位置。含配音的版本可在「更多动作」里开关日语配音。组件离线运行。"
            font: Kirigami.Theme.smallFont
            opacity: 0.8
            wrapMode: Text.WordWrap
            Layout.maximumWidth: Kirigami.Units.gridUnit * 20
        }
    }
}
