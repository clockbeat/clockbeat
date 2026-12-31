function runIt() {
    "use strict"

    console.clear();

    let root = document.querySelector(':root');

    let wakelockSentinel;
    let tick = "&#10003;";
    let goodInput = "";
    let gameOver = false;
    let needsReload = false;
    let randomKey;
    let guesses;
    let currentPageResults;
    let page = {};
    let resetSwitch = 0;

    document.querySelectorAll("*[id]").forEach((val) => {
        page[val.id] = val;
    });

    let table = addET(page.main, "table");
    let hash = location.hash.substring(1);
    let params = hash ? hash.split("&").reduce((res, item) => {
        var parts = item.split('=');
        res[parts[0]] = parts[1];
        return res;
    }, {}) : {}; //If no hash params is empty

    if (!params.type || !gametypes[params.type]) {
        params.type = "wordgame-wle";
        needsReload = true;
    }

    let storageName = params.type;
    let statsStore = new CbStorage("stats");
    let storage = new CbStorage(storageName);
    let settings = new CbStorage("wordgame-settings");
    const typeDetails = gametypes[params.type];
    storage.setItem("type", typeDetails);
    let {pageCount, rowCount, cellCount, background, prefill, combinePages, showProgress} = typeDetails;

    if (params.share) {
        storage.clear();
        if (params.randomKey) {
            randomKey = params.randomKey;
            //storage.setItem("solutions", []);
            storage.setItem("randomKey", params.randomKey);
        }
        if (params.guesses != undefined) {
            const re = new RegExp(`.{1,${cellCount}}`, "g");
            guesses = params.guesses.match(re);
            storage.setItem("guesses", guesses);
        }
        if (params.pageNumber) {
            storage.setItem("pageNumber", params.pageNumber);
        }
        needsReload = true;
    }
    if (needsReload) {
        location = location.pathname + `#type=${params.type}`;
        location.reload();
        return;
    }

    let recentWords = settings.require("recentWords" + cellCount, {});
    let pageNumber = storage.getItem("pageNumber") ?? 0;
    let solutions = [];
    guesses = storage.getItem("guesses") ?? [];
    randomKey = storage.getItem("randomKey");

    let random = mulberry32WithKey(randomKey); //returns new key if blank
    storage.setItem("randomKey", random.key);
    randomKey = random.key;
    if (pageNumber) {
        pageNumber *= 1;
    }

    //console.log(params, typeDetails, randomKey);

    if (pageNumber >= pageCount) {
        pageNumber = pageCount - 1;
    }

    root.style.setProperty("--cells", cellCount);
    root.style.backgroundColor = background;

    if (solutions.length == 0) {
        makeSolutions();
    }

    let leftOptions = document.getElementById("leftoptions");
    Object.keys(gametypes).forEach(key => {
        let div = document.createElement("div");
        div.className = "typelink";
        div.style.backgroundColor = gametypes[key].background;
        div.innerHTML = gametypes[key].iconChar;
        if (key == params.type) {
            div.style.borderColor = "white";
        }
        div.onclick = e => {
            location = location.pathname + "#type=" + key;
            location.reload();
        }
        leftOptions.appendChild(div);
        leftOptions.appendChild(document.createElement("div"));
    });


    let rightOptions = document.getElementById("rightoptions");
    ["--mygreen", "--myyellow", "--mygrey", "--mywhite"].forEach((col, ix) => {
        let div = document.createElement("div");
        div.id = "letter" + (2 - ix);
        div.className = "lettercount";
        div.innerHTML = "&nbsp;";
        div.style.backgroundColor = "var(" + col + ")"
        rightOptions.appendChild(div);
        rightOptions.appendChild(document.createElement("div"));
    });

    if (!combinePages) {
        rightOptions.appendChild(document.createElement("div"));
        let div = document.createElement("div");
        div.className = "lettercount";
        div.style.fontWeight = "bold";
        div.style.color = "white"
        div.innerHTML = pageNumber + 1;
        rightOptions.appendChild(div);
    }

    if (storage.getItem("wakelock") == "on") {
        (async () => {
            try {
                wakelockSentinel = await navigator.wakeLock.request('screen');
                page.wakelock.className = "wakeon";
            } catch (err) {
                console.log(`${err.name}, ${err.message}`);
            }
        })();
    }

    for (let r = 0; r < rowCount; r++) {
        let tr = addET(table, "tr");
        tr.id = "r" + r;
        for (let c = 0; c < cellCount; c++) {
            let td = addET(tr, "td");
            td.id = "r" + r + "c" + c;
            td.innerHTML = "";
            td.style.transitionDelay = (c * 2) / (cellCount + 1) + "s";
            td.onclick = showFavWords;
        }
    }

    page.boxes.innerHTML = "";

    save();

    if (!gameOver) {
        refreshPage();
    }

    //--------------------------------------------------------

    page.reload.onclick = function (e) {
        storage.clear();
        if (wakelockSentinel) {
            storage.setItem("wakelock", "on");
        }
        //storage.setItem("solutions", []);
        location.reload();
    }

    window.addEventListener('hashchange', function () {
        location.reload();
    });

    page.stats.onclick = function (e) {
        location.href = "stats.html#type=" + storageName;
    }

    // if (!navigator.share) {
    //     share.style.display = "none";    
    // }

    page.share.onclick = function (e) {
        const gs = guesses.join("");
        const url = location.href + `&share=1&randomKey=${randomKey}&guesses=${gs}&pageNumber=${pageNumber}`;
        const shareData = {
            title: "Steve's word game " + typeDetails.iconChar,
            text: "Please help me with this ",
            url
        };
        if (navigator.share) {
            navigator.share(shareData);
        } else {
            open(url); //Just for testing
            console.log(url);
        }
    }

    page.wakelock.onclick = async e => {
        resetSwitch++;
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
        if (resetSwitch > 10) {
            let reg = await navigator.serviceWorker.getRegistration();
            await reg.unregister();
            const pathname = location.pathname.split("/")[1];
            caches.delete(pathname + "/" + cacheName);
            location.reload();
        }
    }

    document.addEventListener("visibilitychange", async () => {
        if (wakelockSentinel !== null && document.visibilityState === "visible") {
            wakelockSentinel = await navigator.wakeLock.request('screen');
        }
    });

    document.onkeydown = function (e) {
        resetSwitch = 0;
        if (!gameOver) {
            if (e.key === "Enter") {
                applyWord();
                refreshPage();
                save();
            } else if (e.key === "Backspace") {
                goodInput = goodInput.substring(0, goodInput.length - 1);
                applyWord();
                refreshUserInput();
                save();
            } else if (e.key.toLowerCase() == e.key.toUpperCase() || e.key.length != 1) { //Not alpha
                e.stopPropagation();
                e.preventDefault();
            } else {
                goodInput += e.key.toUpperCase();
                goodInput = goodInput.substring(0, cellCount);
                refreshUserInput();
                save();
            }
        }
    }

    document.onclick = e => {
        page.favwords.close();
    }

    //-------------------------------------------------------------------

    function showFavWords(e) {
        if (gameOver) {
            return;
        }
        let words = getRecentWords().slice(0, 6);
        page.wordlist.innerHTML = "";
        words.forEach(w => {
            let wDiv = document.createElement("div");
            wDiv.innerHTML = w;
            wDiv.onclick = e => {
                goodInput = w;
                if (!refreshUserInput()) {
                    return;
                }
                applyWord();
                refreshPage();
                save();
                page.favwords.close();
                e.stopPropagation();
            }
            wDiv.className = "favword";
            page.wordlist.appendChild(wDiv);
        });
        page.favwords.showModal();
        e.preventDefault();
        e.stopPropagation();
    };


    function makeOverview(pageResults) {
        let foundCount = 0;
        page.boxes.innerHTML = "";
        let barMult = 100 / cellCount;
        for (let p = 0; p < pageCount; p++) {
            let sp = addET(page.boxes, "div", "box");
            sp.style.borderColor = background;
            sp.style.position = "relative";
            let foundbar = addET(sp, "div", "boxbar");
            foundbar.className = "foundbar";

            if (!showProgress) {
                if (pageResults[p].pageDone) {
                    foundbar.style.height = "100%";
                    foundbar.innerHTML = tick;
                    foundCount++;
                }
                continue;
            }
            let letterHintsTotal = pageResults[p].letterHints.total;
            if (combinePages) {

            } else {
                sp.onclick = e => {
                    storage.setItem("pageNumber", p);
                    location.reload();
                };
                if (pageNumber == p) {
                    sp.style.borderColor = "#ffffff";
                }
                sp.style.cursor = "pointer";
            }

            foundbar.style.height = (letterHintsTotal.found * barMult) + "%";

            let matchedbar = addET(sp, "div", "boxbar");
            matchedbar.style.height = (letterHintsTotal.matchedOnly * barMult) + "%";
            matchedbar.className = "matchedbar";

            if (pageResults[p].pageDone) {
                foundbar.innerHTML = tick;
                foundCount++;
            }
        }
        if (foundCount >= pageCount) {
            gameOver = true;
            save();
        }
    }

    function keyboardPress(e) {
        resetSwitch = 0;
        if (!gameOver) {
            goodInput += e.target.innerHTML.toUpperCase();
            goodInput = goodInput.substring(0, cellCount);
            refreshUserInput();
            save();
        }
    }

    function specialPress(type) {
        if (type == 2 && goodInput.length > 0) { //Backspace on screen
            goodInput = goodInput.substring(0, goodInput.length - 1);
            applyWord();
            refreshUserInput();
        } else if (type == 3) { //Enter on screen
            applyWord();
            refreshPage();
        } else {
            refreshUserInput();
        }
        save();
    }

    function applyWord() {
        let row = document.getElementById("r" + guesses.length);
        row.className = "";
        if (goodInput.length != cellCount || guesses.length >= rowCount) {
            //Do this on backspace just to clear error className
            return;
        }
        if (validWords.includes(goodInput.toLowerCase())) {
            guesses.push(goodInput);
            addRecentWord(goodInput);
            goodInput = "";
            return;
        }
        row.className = "bad";
    }

    function splitTdId(id) {
        let arr = id.split(/r|c/);
        return {r: parseInt(arr[1]), c: parseInt(arr[2])};
    }

    function addET(target, type, className) {
        const el = document.createElement(type);
        if (className) {
            el.className = className;
        }
        target.appendChild(el);
        return el;
    }

    function save() {
        storage.setItem("guesses", guesses);
        storage.setItem("pageNumber", pageNumber);
        if (guesses.length == rowCount) {
            gameOver = true;
        }
        if (gameOver) {
            let sols = solutions.join("");
            let balance = rowCount - guesses.length;
            page.pageselect.className = "gameover";
            page.keyboard.className = "gameover";
            for (let p = 0; p < pageCount; p++) {
                let {pageDone} = calculatePage(p);
                let sol = solutions[p];
                let row = document.getElementById("r" + p);
                row.style.marginBottom = "initial";
                row.style.fontStyle = "initial";
                for (let c = 0; c < cellCount; c++) {
                    let cell = document.getElementById("r" + p + "c" + c);
                    cell.innerHTML = sol[c];
                    if (pageDone) {
                        cell.className = "found";
                    } else {
                        cell.className = "";
                    }
                }
                if (pageDone) {
                    balance += 1;
                }
            }
            for (let p = pageCount; p < rowCount; p++) {
                for (let c = 0; c < cellCount; c++) {
                    let cell = document.getElementById("r" + p + "c" + c);
                    cell.innerHTML = "";
                    cell.className = "";
                }
            }
            let stats = statsStore.require(storageName, {scores: Array(rowCount + 1).fill(0), pageCount});
            if (stats["last"] !== sols) {
                stats["last"] = sols;
                stats.scores[balance]++;
                stats["lastScore"] = balance; //how much left
                statsStore.setItem(storageName, stats);
            }
        }
    }

    function calculatePage(pagenum) {
        let foundCount = 0;
        let pageDone = false;
        let pageFull = false;
        let rowResults = []; // 0=no match 1=misplaced 2=found
        let letterResults = {};
        let partSolved = new Array(cellCount).fill("");
        let letterHints = {
            total: {matched: 0, found: 0},
            misplaced: {},
            solved: new Array(cellCount).fill(0),
            partSolved
        };
        let misplaced = letterHints.misplaced;
        let hintsData = {};
        let solution = solutions[pagenum].toUpperCase().split("");
        guesses.forEach((guess, ix) => {
            let matchedLetters = {};
            let rowResult = [];
            let workGuess = [...guess];
            if (!pageFull) {
                rowResults.push(rowResult);
                let sol = [...solution];
                let solMiss = [...solution];
                foundCount = 0;
                for (let c = 0; c < cellCount; c++) {
                    rowResult[c] = 0;
                    if (workGuess[c] == sol[c]) {
                        rowResult[c] = 2;
                        foundCount++;
                        letterResults[workGuess[c]] = 2;
                        sol[c] = "*";
                        matchedLetters[workGuess[c]] = (matchedLetters[workGuess[c]] ?? 0) + 1;
                        workGuess[c] = "?";
                        partSolved[c] = solution[c];
                        letterHints.solved[c] = 1;
                    } else {
                        if (solMiss.includes(workGuess[c])) {
                            misplaced[workGuess[c]] = misplaced[workGuess[c]] ?? new Array(cellCount).fill(0);
                            misplaced[workGuess[c]][c] = 1;
                            solMiss[solMiss.indexOf(workGuess[c])] = "*";
                        }
                    }
                }
                if (foundCount == cellCount) {
                    pageDone = true;
                    if (combinePages) {
                        letterResults = {};
                        solution.forEach(letr => {
                            misplaced[letr] = new Array(cellCount).fill(1);
                        })
                    } else {
                        pageFull = true;
                    }
                }
                //When we get here correct workGuess[n] will contain "?"
                //and sol[n]  will contain "*"
                for (let c = 0; c < cellCount; c++) {
                    const char = workGuess[c]; //already has full matches as "?"
                    const hit = sol.indexOf(char);
                    if (hit >= 0) {
                        if (rowResult[c] == 0) {
                            rowResult[c] = 1;
                        }
                        if (!letterResults[char]) {
                            letterResults[char] = 1;
                        }
                        sol[hit] = "*"; //overwrite so duplicates match next occurence
                        matchedLetters[char] = (matchedLetters[char] ?? 0) + 1;
                    } else {
                        if (letterResults[char] === undefined) {
                            letterResults[char] = 0;
                        }
                    }
                }
                Object.keys(matchedLetters).forEach(char => {
                    if (!hintsData[char]) {
                        hintsData[char] = {matched: 0, found: 0};
                    }
                    if (hintsData[char].matched < matchedLetters[char]) {
                        hintsData[char].matched = matchedLetters[char]
                    }
                    hintsData[char].found = 0;
                });
            }
        });
        partSolved.forEach(char => {
            if (char) {
                hintsData[char].found += 1;
            }
        });
        Object.keys(hintsData).forEach(key => {
            if (hintsData[key].matched < hintsData[key].found) {
                hintsData[key].matched = hintsData[key].found;
                //fixed where dup letter found on different rows
            }
            letterHints.total.matched += hintsData[key].matched;
            letterHints.total.found += hintsData[key].found;
        });
        letterHints.total.matchedOnly = letterHints.total.matched - letterHints.total.found;
        delete letterResults["?"];
        return {rowResults, letterResults, letterHints, pageDone};
    }

    function refreshUserInput() {
        resetSwitch = 0;
        if (!currentPageResults) {
            applyUserInput();
            return true;
        }
        let ret = true;
        let failTypes = Array(cellCount).fill("");
        goodInput.split("").forEach((letter, ix) => {
            if (currentPageResults.letterResults[letter] === 0) {
                failTypes[ix] = "absent";
                ret = false;
            }

            let hints = currentPageResults.letterHints;

            let missed = hints.misplaced[letter];
            if (missed && missed[ix] == 1) {
                failTypes[ix] = "knownmiss";
                ret = false;
            }

            if (hints.solved[ix] && !hints.partSolved[ix].includes(letter)) {
                failTypes[ix] = "solvedmiss";
                ret = false;
            }

        });

        applyUserInput(failTypes);
        if (!ret) {
            navigator.vibrate(200);
        }
        return ret;
    }

    function applyUserInput(failTypes) {
        let r = guesses.length;
        for (let c = 0; c < cellCount; c++) {
            let cell = document.getElementById("r" + r + "c" + c);
            cell.innerHTML = goodInput[c] ?? "";
            if (failTypes) {
                cell.className = failTypes[c];
            }
        }
    }

    function refreshPage() {
        //New word will have been included
        let pageResults = [];
        let pnum = pageNumber;
        for (let p = 0; p < pageCount; p++) {
            pageResults.push(calculatePage(p));
        }
        if (combinePages) {
            //We add a row to pageResults beyond the pages and only use that here
            pnum = pageCount;
            pageResults.push(combinePageRows(pageResults));
        }

        console.log(pageResults);
        storage.setItem("hints", pageResults[pnum].letterHints);

        let {rowResults, letterResults, pageDone, combinedPageLetters} = pageResults[pnum];

        //combinedPageLetters have hit or missed letters with the page
        //they appear on
        //TODO

        currentPageResults = {...pageResults[pnum]};
        //let r = guesses.length;
        rowResults.forEach((result, ix) => {
            let foundCount = 0;
            for (let c = 0; c < cellCount; c++) {
                let cell = document.getElementById("r" + ix + "c" + c);
                const guessChar = guesses[ix][c];
                cell.innerHTML = guessChar ?? "";
                if (result[c] == 2) {
                    cell.className = "found";
                    foundCount++;
                } else if (result[c] == 1) {
                    cell.className = "misplaced";
                } else {
                    cell.className = "wrong";
                }
                if (combinePages && guessChar) {
                    let page = combinedPageLetters[guessChar];
                    if (page !== undefined && pageResults[page].pageDone) {
                        cell.className = "completed";
                    }
                }
            }
            let row = document.getElementById("r" + ix);
            if (foundCount == cellCount && !solutions.includes(guesses[ix].toLowerCase())) {
                row.style.fontStyle = "italic";
            }
            if (ix == prefill - 1) {
                row.style.marginBottom = "0.5em"
            }
        });
        if (!pageDone && guesses.length < rowCount) {
            applyUserInput();
        }

        let letterCount = new Array(4).fill(0);
        letterCount[0] = 26;
        Object.values(letterResults).forEach(value => {
            letterCount[value + 1]++;
            letterCount[0]--;
        });
        letterCount.forEach((val, ix) => {
            document.getElementById("letter" + (ix - 1)).innerHTML = val;
        });


        makeKeyboard(letterResults);
        makeOverview(pageResults);
    }

    function combinePageRows(pageResults) {
        let rowResults = [];
        for (let n = 0; n < guesses.length; n++) {
            rowResults.push(new Array(cellCount).fill(0));
        }
        let letterResults = {};
        let letterHints = {solved: new Array(cellCount).fill(1), partSolved: new Array(cellCount).fill(""), misplaced: {}}
        let pageDone = true;
        let combinedPageLetters = {};
        for (let p = 0; p < pageCount; p++) {
            let cp = pageResults[p]; //calculatePage(p);
            cp.rowResults.forEach((rr, rix) => {
                rr.forEach((r, cix) => {
                    rowResults[rix][cix] = Math.max(rowResults[rix][cix], r);
                });
            });
            Object.keys(cp.letterResults).forEach(key => {
                letterResults[key] = Math.max(letterResults[key] ?? 0, cp.letterResults[key]);
            });

            letterHints.misplaced = {...letterHints.misplaced, ...cp.letterHints.misplaced}

            //letterHints.solved becomes whole column solved
            //partSolved becomes all column solved letters
            for (let ix = 0; ix < cellCount; ix++) {
                letterHints.solved[ix] = letterHints.solved[ix] && cp.letterHints.solved[ix];
                letterHints.partSolved[ix] += cp.letterHints.partSolved[ix];
            }

            solutions.forEach((sol, ix) => {
                sol.split("").forEach(letr => {
                    combinedPageLetters[letr.toUpperCase()] = ix;
                })
            });

            if (!cp.pageDone) {
                pageDone = false;
            }
        }
        return {rowResults, letterResults, letterHints, pageDone, combinedPageLetters};
    }

    function makeSolutions() {
        let loopCount = 0;
        let hasGuesses = !!guesses.length;
        do {
            loopCount = 0;
            solutions = [];
            let wordsUsed = [];
            let lettersUsed = new Set();
            for (let p = 0; p < pageCount + prefill; p++) {
                let pos;
                let isOk;
                do {
                    isOk = true;
                    pos = Math.floor(solutionWords.length * random.calc());
                    if (combinePages && p < pageCount) {
                        isOk = solutionWords[pos].split("").every(letter => {
                            return !lettersUsed.has(letter);
                        });
                    }
                    loopCount++;
                } while ((wordsUsed.includes(solutionWords[pos]) || !isOk) && loopCount <= 1000);
                const word = solutionWords[pos];
                word.split("").forEach(letter => {
                    lettersUsed.add(letter);
                });
                if (p < pageCount) {
                    solutions.push(word);
                    wordsUsed.push(word);
                } else {
                    if (!hasGuesses) {
                        guesses.push(word.toUpperCase());
                    }
                    wordsUsed.push(word);
                }
            }
        } while (loopCount >= 1000);
        //storage.setItem("solutions", solutions); //all it takes!
    }

    function makeKeyboard(letterResults) {
        let keyboardLetters = ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", 1, "A", "S", "D", "F", "G", "H", "J", "K", "L", 2, "Z", "X", "C", "V", "B", "N", "M", 3];
        let letterClasses = ["wrong", "misplaced", "found"];
        let specials = ["", "", "&#x232b;", "Enter"];
        let kb = document.getElementById("keyboard");
        kb.innerHTML = "";
        keyboardLetters.forEach(letter => {
            let key = document.createElement("div");
            if (isFinite(letter)) {
                key.className = "indent" + letter;
                key.innerHTML = specials[letter];
                key.onclick = e => {specialPress(letter)};
            } else {
                const letterClass = letterResults[letter.toUpperCase()];
                if (letterClass !== undefined) {
                    key.className = "key " + letterClasses[letterClass];
                } else {
                    key.className = "key";
                }
                key.onclick = keyboardPress;
                key.innerHTML = letter;
            }
            kb.appendChild(key);
        });
    }

    function mulberry32WithKey(code) {
        const letters = "BCDFGHJKMPRSTWXY";
        if (!code) {
            code = "";
            for (let n = 0; n < 6; n++) {
                code += letters[Math.floor(Math.random() * 16)];
            }
        }
        let a = code.split("").reduce((cum, char) => {
            return (cum << 4) + letters.indexOf(char);
        }, 0);
        return {
            key: code, calc: function () {
                let t = a += 0x6D2B79F5;
                t = Math.imul(t ^ t >>> 15, t | 1);
                t ^= t + Math.imul(t ^ t >>> 7, t | 61);
                return ((t ^ t >>> 14) >>> 0) / 4294967296;
            }
        };
    }

    function addRecentWord(word) {
        let least = 9999999;
        let leastWord;
        let count = 0;
        Object.keys(recentWords).forEach(w => {
            let low = recentWords[w] *= 0.9999;
            if (low < least) {
                leastWord = w;
                least = low;
            }
            count++;
        });

        if (!recentWords[word]) {
            if (count >= 20) {
                delete recentWords[leastWord];
            }
            recentWords[word] = 0;
        }
        recentWords[word]++;
        settings.setItem("recentWords" + cellCount, recentWords);
    }

    function getRecentWords() {
        let wordList = [];
        let sorted = [...Object.entries(recentWords)];
        sorted.sort((a, b) => {
            return b[1] - a[1];
        }).forEach(w => {
            wordList.push(w[0]);
        });
        return wordList;
    }
}
