import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

// Right-click action menu for the pet. Shared by the layer-shell menu window
// and the panel-widget fallback.
Rectangle {
    id: root

    // Pink themed menu button matching the XiaoFan palette, independent of
    // the active Plasma colour scheme.
    component PinkButton: QQC2.Button {
        id: control
        implicitHeight: 30
        font.pixelSize: 12
        padding: 4
        background: Rectangle {
            radius: 8
            color: control.pressed ? "#f5a3bf" : control.hovered ? "#ffd4e2" : "#ffe8f0"
            border.width: 1
            border.color: control.pressed ? "#d95f8d" : "#e490a9"
        }
        contentItem: Text {
            text: control.text
            color: "#5a2a44"
            font.pixelSize: control.font.pixelSize
            font.bold: control.font.bold
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            elide: Text.ElideRight
        }
    }

    property int petSize: 254
    property bool dialogues: true
    property bool react: true
    property int strollMode: 0
    property bool allowPick: true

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
    signal dismissRequested()

    readonly property var tricksActions: [
        { label: "捂脸偷看", key: "peek" },
        { label: "抱住光标", key: "pointerHug" },
        { label: "趴着伸懒腰", key: "stretch" },
        { label: "抱紧关机键", key: "powerHug" },
        { label: "盖个爪印", key: "pawPrint" },
        { label: "变出金钥匙", key: "magicKey" },
        { label: "倒扣玻璃杯", key: "glassTrick" },
        { label: "摇杆夹娃娃", key: "joystick" },
        { label: "探头跳上", key: "hopGreet" },
        { label: "蹭头抢跑", key: "nuzzleDash" }
    ]
    readonly property var momentsActions: [
        { label: "变出猫耳", key: "catEars" },
        { label: "长出兔耳", key: "rabbit" },
        { label: "偷吃爆米花", key: "popcorn" },
        { label: "偷翻日记", key: "diary" },
        { label: "探头登场", key: "popUp" },
        { label: "摘星送你", key: "starPick" },
        { label: "跳起来欢呼", key: "cheerJump" },
        { label: "圣诞星愿", key: "snowWish" },
        { label: "俏皮靠近", key: "teaseStep" }
    ]
    readonly property var stageActions: [
        { label: "活力主唱", key: "singVocal" },
        { label: "键盘手小梵", key: "singKeys" },
        { label: "架子鼓独奏", key: "singDrums" },
        { label: "电吉他狂欢", key: "singGuitar" },
        { label: "闭眼轻摇", key: "musicSway" },
        { label: "举杯致意", key: "cheersPose" },
        { label: "开心跟唱", key: "singAlong" },
        { label: "张臂邀舞", key: "openArms" },
        { label: "举杯比耶", key: "toastCheer" }
    ]
    readonly property var skinActions: [
        { label: "Q版·小梵", key: "skin:fan" },
        { label: "原版服装", key: "skin:original" },
        { label: "丰饶女神", key: "skin:goddess" }
    ]
    readonly property var theatreActions: [
        { label: "歪头敬你一杯", key: "offer" },
        { label: "闭眼回味", key: "savor" },
        { label: "吓一跳", key: "startle" },
        { label: "单脚站稳", key: "balance" },
        { label: "突然回神", key: "sober" },
        { label: "钢琴独奏", key: "piano" },
        { label: "爱心招手", key: "greet" },
        { label: "画一片星空", key: "paint" },
        { label: "转身赌气", key: "glare" },
        { label: "眨眼暗号", key: "wink" },
        { label: "蹭蹭冒心", key: "snuggle" },
        { label: "小跳急刹", key: "dash" },
        { label: "抓住小箭头", key: "catch" }
    ]
    readonly property var moreActions: [
        { label: "日语配音", key: "toggleVoice" },
        { label: "切换音色 · 3 / 2", key: "toggleBank" },
        { label: "短待机开关", key: "toggleShortIdle" },
        { label: "定时讨酒开关", key: "toggleDrinkPrompt" },
        { label: "再来一次登场", key: "entry" },
        { label: "提起演示", key: "lift" },
        { label: "我才没醉", key: "tipsy" },
        { label: "送你一颗心", key: "heart" },
        { label: "撒娇招呼", key: "call" },
        { label: "夸夸她", key: "smile" },
        { label: "戳戳脸颊", key: "poke" },
        { label: "嘘，替我保密", key: "shush" },
        { label: "吃醋了", key: "jealous" },
        { label: "看那边 · 点指尖", key: "point" },
        { label: "明天见 · 挥手鞠躬", key: "bye" },
        { label: "斜向连续改道", key: "tour" },
        { label: "左右往返", key: "demo" },
        { label: "可灵漫步", key: "turn" }
    ]
    readonly property var sleepActions: [
        { label: "打哈欠", key: "yawn" },
        { label: "打个盹", key: "nap" },
        { label: "睡觉", key: "sleep" },
        { label: "轻声叫醒", key: "wake" }
    ]

    color: "#fbf7fb"
    border.color: "#d8a7bc"
    border.width: 1
    radius: 12

    MouseArea {
        anchors.fill: parent
        acceptedButtons: Qt.AllButtons
        onWheel: function (wheel) {}
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 10
        spacing: 6

        RowLayout {
            Layout.fillWidth: true
            QQC2.Label {
                text: "小梵桌宠"
                font.bold: true
                font.pixelSize: 15
                color: "#45273e"
            }
            Item { Layout.fillWidth: true }
            PinkButton {
                text: "×"
                implicitWidth: 28
                implicitHeight: 26
                onClicked: root.dismissRequested()
            }
        }

        Flickable {
            id: flick
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            contentWidth: width
            contentHeight: content.implicitHeight
            boundsBehavior: Flickable.StopAtBounds

            ColumnLayout {
                id: content
                width: flick.width
                spacing: 5

                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    PinkButton {
                        Layout.fillWidth: true
                        text: "叫小梵 · 歪头回应"
                        onClicked: root.actRequested("look")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "和小梵碰杯"
                        onClicked: root.actRequested("toast")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "万魔殿幸运杯"
                        onClicked: root.actRequested("luckyCup")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "递杯冰水醒酒"
                        onClicked: root.actRequested("soberIce")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "爱心邀请"
                        onClicked: root.inviteRequested()
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        visible: root.allowPick
                        text: "选个落脚点…"
                        onClicked: root.pickRequested()
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "走回面板"
                        onClicked: root.homeRequested()
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "现在回头"
                        onClicked: root.turnRequested()
                    }
                }

                Text {
                    text: "桌面把戏"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.tricksActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "奇遇时刻"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.momentsActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "小梵剧场"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.theatreActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "舞台与唱歌"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.stageActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "换装形态"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 3
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.skinActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "打盹与睡觉"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.sleepActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "更多动作"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    Repeater {
                        model: root.moreActions
                        delegate: PinkButton {
                            Layout.fillWidth: true
                            text: modelData.label
                            font.pixelSize: 12
                            implicitHeight: 28
                            onClicked: root.actRequested(modelData.key)
                        }
                    }
                }

                Text {
                    text: "散步"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 3
                    columnSpacing: 5
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.strollMode === 0 ? "● " : "○ ") + "停下"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.modeRequested("off")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.strollMode === 1 ? "● " : "○ ") + "沿面板"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.modeRequested("rail")
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.strollMode === 2 ? "● " : "○ ") + "自由"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.modeRequested("free")
                    }
                }

                Text {
                    text: "设置"
                    font.bold: true
                    font.pixelSize: 13
                    color: "#8f3b65"
                    topPadding: 4
                }
                GridLayout {
                    Layout.fillWidth: true
                    columns: 2
                    columnSpacing: 5
                    rowSpacing: 4
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.dialogues ? "✓ " : "  ") + "显示对话气泡"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.dialoguesToggleRequested(!root.dialogues)
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.react ? "✓ " : "  ") + "主动回应鼠标停留"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.reactToggleRequested(!root.react)
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.petSize === 192 ? "● " : "○ ") + "小号"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.sizeRequested(192)
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.petSize === 254 ? "● " : "○ ") + "标准"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.sizeRequested(254)
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: (root.petSize === 344 ? "● " : "○ ") + "大号"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.sizeRequested(344)
                    }
                    PinkButton {
                        Layout.fillWidth: true
                        text: "组件设置…"
                        font.pixelSize: 12
                        implicitHeight: 28
                        onClicked: root.configureRequested()
                    }
                }
            }
        }
    }
}
