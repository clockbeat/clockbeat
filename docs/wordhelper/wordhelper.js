"use strict"

let wakelockSentinel;
let selected;
let nextKey = 0;
let keyList = [];
let solved = [0, 0, 0, 0, 0];
let black = "&#9632;";
let white = "&#9633;";
let storageName = "wordhelper";
let storage = new CbStorage(storageName);
let currentKey = storage.getItem("currentKey") ?? "data1";
let pageData = storage.getItem(currentKey) ?? {hits: "", misses: ""};
let page = {};
let gameData = {};
console.log("Stored key", currentKey);

document.querySelectorAll("*[id]").forEach((val) => {
    page[val.id] = val;
});
let table = addET(page.main, "table");


if (storage.getItem("wakelock") == "on") {
    (async () => {
        wakelockSentinel = await navigator.wakeLock.request('screen');
        page.wakelock.className = "wakeon";
    })();
}

let params = location.hash.substring(1).split("&").reduce((res, item) => {
    var parts = item.split('=');
    res[parts[0]] = parts[1];
    return res;
}, {}); //If no hash params is empty
let cellCount = params["cellCount"] ?? 5;
let hitsString = params["hits"];
let missString = params["miss"];
if (cellCount && hitsString != undefined && missString != undefined) {
    currentKey = "data0";
}

let lsKeys = storage.keys();
if (lsKeys.length > 0) {
    lsKeys.forEach(key => {
        if (key.startsWith("data")) {
            keyList.push(key);
            let num = parseInt(key.substring(4, 99));
            nextKey = (num < nextKey) ? nextKey : num;
        }
        if (key.startsWith("game")) {
            keyList.push(key);
        }
    });
}
if (!keyList.includes(currentKey)) {
    keyList.push(currentKey);
    let num = parseInt(currentKey.substring(4, 99));
    nextKey = (num < nextKey) ? nextKey : num;
}

keyList.sort((a, b) => {
    a = a.replace("data", "").replace("game", "99999");
    b = b.replace("data", "").replace("game", "99999");
    return a - b;
});

nextKey++;

function deleteEmptyKeys() {
    keyList.forEach(key => {
        if (key == currentKey) return;
        let pack = storage.getItem(key);
        if (!pack.hits.join("") && !pack.misses.join("")) {
            storage.removeItem(key);
        }
        storage.save();
    });
}

buildGameList();

page.listicon.onclick = e => {
    page.gamelist.style.display = "block";
    e.preventDefault();
    e.stopPropagation();
}

window.addEventListener("focus", e => {
    location.reload();
});

page.right.onclick = e => {
    save();
    let ix = keyList.indexOf(currentKey);
    if (ix == keyList.length - 1) {
        storage.setItem("currentKey", keyList[0]);
    } else {
        storage.setItem("currentKey", keyList[ix + 1]);
    }
    deleteEmptyKeys();
    location.reload();
}

page.left.onclick = e => {
    save();
    let ix = keyList.indexOf(currentKey);
    if (ix == 0) {
        storage.setItem("currentKey", keyList[keyList.length -1]);
    } else {
        storage.setItem("currentKey", keyList[ix - 1]);
    }
    deleteEmptyKeys();
    location.reload();
}

page.plus.onclick = e => {
    currentKey = null;
    save();
    deleteEmptyKeys();
    location.reload();
}

page.wakelock.onclick = async e => {
    if (!wakelockSentinel) {
        try {
            wakelockSentinel = await navigator.wakeLock.request('screen');
            page.wakelock.className = "wakeon";
            storage.setItem("wakelock", "on");
        } catch (err) {
            // the wake lock request fails - usually system related, such being low on battery
            console.log(`${err.name}, ${err.message}`);
        }
    } else {
        wakelockSentinel.release();
        page.wakelock.className = "wakeoff";
        wakelockSentinel = null;
        storage.setItem("wakelock", "off");
    }
}

page.body.onclick = e => {
    page.gamelist.style.display = "none";
}

document.addEventListener("visibilitychange", async () => {
    if (wakelockSentinel !== null && document.visibilityState === "visible") {
        wakelockSentinel = await navigator.wakeLock.request('screen');
    }
});

for (let r = 0; r < 15; r++) {
    let tr = addET(table, "tr");
    tr.className = "";
    tr.id = "r" + r;
    for (let c = 0; c < 6; c++) {
        let td = addET(tr, "td");
        td.id = "r" + r + "c" + c;
        td.innerHTML = "";
        applyTdOnClick(td);
        if (c == 5) {
            td.className = "del";
            td.innerHTML = "&#9776;";
            if (r == 0) {
                tr.className = "b";
                td.innerHTML = "&#10006;"; //x
            }
        }
    }
}
//save();

unpack(pageData.hits, pageData.misses);

page.boxes.innerHTML = "";
keyList.forEach(key => {
    let sp = document.createElement("span");
    let thekey = key;
    sp.innerHTML = (currentKey === key) ? black : white;
    if (key.startsWith("game")) {
        sp.className = "game";
    }
    sp.onclick = e => {
        storage.setItem("currentKey", thekey);
        location.reload();
    };
    sp.style.margin = "auto";
    page.boxes.appendChild(sp);
});

function unpack(hits, misses) {
    let rows = Math.ceil(hits.length / 5);
    let n;
    let charPtr = 0;
    let char;
    let trs = [...document.querySelectorAll("tr")].sort((a, b) => {
        return a.id < b.id;
    });
    for (n = 0; n < rows; n++) {
        let td;
        trs[n].className = "b";
        for (let c = 0; c < cellCount; c++) {
            char = hits[charPtr++];
            if (char != "-" && char != "") {
                td = document.getElementById("r" + n + "c" + c);
                td.innerHTML = char;
                td.className = "found";
            }
        }
        td = document.getElementById("r" + n + "c" + 5);
        td.innerHTML = "&#10006;"; //x
    }
    charPtr = 0;
    for (; n < trs.length; n++) {
        if (charPtr >= misses.length) {
            break;
        }
        trs[n].className = "a";
        for (let c = 0; c < cellCount; c++) {
            char = misses[charPtr++];
            let td = document.getElementById("r" + n + "c" + c);
            if (char == char.toUpperCase()) {
                td.innerHTML = char;
            } else {
                td.innerHTML = char.toUpperCase();
                td.className = "selected";
            }
        }
        let td = document.getElementById("r" + n + "c" + 5);
        td.innerHTML = "&#10006;"; //x
    }
    save();
}

if (currentKey == "data0" && hitsString) {
    unpack(hitsString, missString);
    location = location.href.split("#")[0];;
}

processSolved();

page.reload.onclick = function (e) {
    storage.removeItem(currentKey);
    const ix = keyList.indexOf(currentKey);
    keyList.splice(ix, 1);
    if (keyList.length > 0) {
        storage.setItem("currentKey", keyList[Math.max(0, ix - 1)]);
    } else {
        storage.clear();
        if (wakelockSentinel) {
            storage.setItem("wakelock", "on");
        }
    }
    location.reload();
}

page.input.oninput = function (e) {
    const chr = page.input.value.toUpperCase();
    page.input.blur();
    if (chr == chr.toLowerCase()) {
        return;
    }
    page.input.value = "";
    let match;
    if (selected.className == "" || selected.className == "selected") {
        if (match = Array.from(document.querySelectorAll("tr.a td")).find(tc => {
            return (tc.innerHTML === chr);
        })) {
            let equiv = document.getElementById(match.parentElement.id + "c" + selected.id.split("c")[1]);
            equiv.className = "absent";
            if (selected && selected.className == "selected") {
                selected.className = "";
            }
            return;
        }
        let tr = selected.parentElement;
        document.getElementById(tr.id + "c5").innerHTML = "&#10006;"; //x
        tr.className = "a";
        for (let n = 0; n < 5; n++) {
            let td = document.getElementById(tr.id + "c" + n);
            td.innerHTML = chr;
        }
        if (selected.className == "selected") {
            selected.className = "absent";
        }
    } else { //Here for green
        selected.innerHTML = chr;
    }
    selected = null;
    save();
    location.reload();
}

function applyTdOnClick(td) {
    let {r, c} = splitTdId(td.id);
    let tr = td.parentElement;
    if (c == 5) { //side icon
        td.onclick = e => {
            if (tr.className == "") {
                //make solution line
                tr.className = "b";
                td.innerHTML = "&#10006;"; //x
                tr.remove();
                table.prepend(tr);
            } else {
                console.log(r, "del");
                for (let cx = 0; cx < 5; cx++) {
                    let tx = document.getElementById("r" + r + "c" + cx);
                    tx.innerHTML = "";
                    tx.className = "";
                }
                tr.remove();
                tr.className == "a";
                table.appendChild(tr);
                td.innerHTML = "&#9776;"; //hamburger
                tr.className = "";
            }
            save();
        };
    } else { //body square
        td.onclick = e => {
            console.log(r, c);
            page.input.value = "";
            if (selected && (selected.className == "selected" || selected.className == "found")) {
                selected.className = "";
            }
            selected = td;
            if (tr.className == "") {
                selected.className = "selected";
                page.input.focus();
            } else if (tr.className == "a") {
                if (selected.className) {
                    selected.className = "";
                } else {
                    selected.className = "absent";
                }
            } else if (tr.className == "b") {
                if (selected.className) {
                    selected.className = "";
                    selected.innerHTML = "";
                } else {
                    selected.className = "found";
                    page.input.focus();
                }
            }
            save();
            processSolved();
        };
    }
}

function splitTdId(id) {
    let arr = id.split(/r|c/);
    return {r: parseInt(arr[1]), c: parseInt(arr[2])};
}

function addET(target, type) {
    const el = document.createElement(type);
    target.appendChild(el);
    return el;
}

function packPage() {
    let hits = [];
    let misses = [];
    Array.from(document.querySelectorAll("tr.b td")).forEach((x, ix) => {
        if (ix % 6 != 5) {
            //console.log("Type b", x.innerHTML);
            hits.push(x.innerHTML);
        }
    });
    Array.from(document.querySelectorAll("tr.a td:not(:empty)")).forEach((x, ix) => {
        if (ix % 6 != 5) {
            //console.log("Type a ", x.innerHTML);
            if (x.className == "selected" || x.className == "absent") {
                misses.push(x.innerHTML.toLocaleLowerCase());
            } else {
                misses.push(x.innerHTML);
            }
        }
    });
    return {hits, misses};
}

function save() {
    let pack = packPage();
    if (!currentKey) {
        currentKey = "data" + nextKey;
        pack = {hits: "", misses: ""}
    }
    storage.setItem(currentKey, pack);
    storage.setItem("currentKey", currentKey);
    storage.save();
}

function buildGameList() {
    for (let n = 0; n < localStorage.length; n++) {
        let key = localStorage.key(n);
        if (!key.startsWith("wordgame")) continue;
        let content = JSON.parse(localStorage.getItem(key));
        if (!content.guesses) continue;
        gameData[content.type.iconChar] = content; //TODO update on click
    }
    Object.keys(gameData).sort().forEach(key => {
        let li = document.createElement("li");
        li.id = "wg" + key;
        li.innerHTML = key;
        li.style.padding = "none";
        //li.style.color = "lightblue";
        page.gamelist.appendChild(li);
        li.onclick = e => {
            buildGamePage(key);
            location.reload();
            e.preventDefault();
            e.stopPropagation();
        }
    });

    if (currentKey.startsWith("game")) {
        let gameNo = currentKey.slice(4) * 1;
        buildGamePage(gameNo);
        page.listicon.innerHTML = gameNo;
    } else {
        page.listicon.innerHTML = "W";
    }

    function buildGamePage(key) {
        let misses = [];
        let solutionRows = 1;
        console.log(key);
        storage.setItem("currentKey", "game" + key);
        let hints = gameData[key].hints;
        let type = gameData[key].type;
        if (type.combinePages) {
            solutionRows = type.pageCount;
        }
        let hits = new Array(solutionRows * cellCount).fill("");
        //hints.misplaced shows as yellow - may have been solved
        //hints.partsolved - green letters, poss multiple per pos
        //hints.solved - fully solved columns
        hints.partSolved.forEach((ps, ix) => {
            if (!ps) return;
            for (let n = 0; n < ps.length; n++) {
                hits[ix + (n * cellCount)] = ps[n];
                delete hints.misplaced[ps[n].toUpperCase()];
            }
        });
        Object.keys(hints.misplaced).forEach(mi => {
            let ps = hints.misplaced[mi];
            for (let n = 0; n < cellCount; n++) {
                misses.push(
                    ps[n] ? mi.toLowerCase() : mi.toUpperCase()
                )
            }
        });

        storage.setItem("game" + key, {hits, misses});
    }
}

function processSolved() {
    solved = [0, 0, 0, 0, 0];
    for (let r = 0; r < 12; r++) {
        let row = table.querySelectorAll("tr").item(r);
        for (let c = 0; c < 5; c++) {
            let td = row.querySelectorAll("td").item(c);
            if (row.className == "b") {
                if (td.className == "found") {
                    solved[c] = Math.max(solved[c], 1);
                } else {
                    solved[c] = 2;
                }
            } else if (row.className == "a") {
                if (solved[c] == 1 && td.className != "absent") {
                    td.className = "unusable";
                } else if (td.className == "unusable") { //TODO
                    td.className = "";
                }
            }
        }
    }
}

