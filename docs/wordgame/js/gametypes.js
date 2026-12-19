"use strict"

let gametypes = {

    "wordgame-oct": {
        pageCount: 8,
        rowCount: 12,
        cellCount: 5,
        prefill: 0,
        background: "#385d7c",
        iconChar: "8",
        showProgress: true
    },
    "wordgame-vi": {
        pageCount: 6,
        rowCount: 12,
        cellCount: 5,
        prefill: 2,
        background: "#487c38",
        iconChar: "6",
        showProgress: true
    },
    "wordgame-wle": {
        pageCount: 1,
        rowCount: 6,
        cellCount: 5,
        prefill: 0,
        background: "#000000",
        iconChar: "1",
        combinePages: true,
        showProgress: true
    },
    "wordgame-zor": {
        pageCount: 2,
        rowCount: 11,
        cellCount: 5,
        prefill: 1,
        background: "#666666",
        iconChar: "2",
        combinePages: true,
        showProgress: false
    },
    "wordgame-wax": {
        pageCount: 3,
        rowCount: 12,
        cellCount: 5,
        prefill: 0,
        background: "#660000",
        iconChar: "3",
        combinePages: true,
        showProgress: true
    },

}