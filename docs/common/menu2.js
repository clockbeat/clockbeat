"use strict"

function CbMakeMenu(menuFunc, secretFunc, profile) {

    //  mainMenuFunc supplies an array of menu objects
    // title - the title 
    //     url - a simple url
    // or: func - a function to execute
    // or: submenu - a function which will supply an array of menu objects

    let mainMenu = {func: menuFunc}; //sub menus also have parentMenu:

    if (document.getElementById("cbMenuDiv")) {
        console.log("Menu updated");
        mainMenu = {func: menuFunc};
        return;
    }

    if (!profile) {
        profile = {};
    }
    if (!profile.theme) {
        profile.theme = {};
    }

    let menuDiv;
    let secretCount = 0;
    let themeColor = profile.theme.themecolor ?? [255, 255, 255];
    let menuColor = CbColorMode(themeColor, 80);
    let menuDivStyle = `
        position: fixed;
        top: 0px;
        left: 3em;
        font-size: 80%;
        min-width: 40vw;
        max-height: 70vh;
        text-align: left;
        box-shadow: grey 10px 5px 5px;
        border-style: solid;
        border-width: 1px;
        border-radius: 0.4em;
        padding-left: 0.2em;
        background-color: ${menuColor};
        user-select: none;
        columns: auto 20vw;
        padding-top: 1em;
        `
    let img = document.createElement("img");
    img.style.position = profile.position ?? "absolute";
    img.style.top = 0;
    img.style.left = 0;
    img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cpath d='M15.727 25.714h128.546m-128.546 30h128.546m-128.546 30h128.546' style='fill:none;stroke:%23000;stroke-width:19.127;stroke-linecap:round;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1'/%3E%3C/svg%3E";
    img.style.width = "2em";
    img.style.padding = "1em";
    img.style.cursor = "pointer";
    img.onclick = e => {
        if (menuDiv.style.display != "none") {
            secretCount++;
            console.log("Secret count", secretCount);
            if (secretCount >= 5 && secretFunc) {
                secretFunc();
            }
            resetMenu();
            e.stopPropagation();
            return;
        }
        menuDiv.style.display = "block";
        window.commonMenuOpen = true;
        resetMenu();
        e.stopPropagation();
        secretCount = 0;
    }
    document.documentElement.addEventListener("click", e => {
        closeMenu();
    });
    document.body.appendChild(img);

    menuDiv = document.createElement("div");
    menuDiv.id = "cbMenuDiv";
    menuDiv.style.cssText = menuDivStyle;
    menuDiv.style.display = "none";

    menuDiv.onclick = e => {
        //menuDiv.style.display = "block";
        e.stopPropagation();
    }
    document.body.appendChild(menuDiv);


    function closeMenu() {
        resetMenu();
        menuDiv.style.display = "none";
        window.commonMenuOpen = false;
    }

    function resetMenu() {
        updateMenu(mainMenu);
    }

    function updateMenu(menu) {
        menuDiv.style.cssText = menuDivStyle;
        if (!menu) {
            menu = mainMenu;
        }
        let controls = {style: {}, menuDiv};
        let items = menu.func(controls);

        items.unshift({
            title: "&#x21a9;", css: "font-size: 200%", func: e => {
                if (menu.parentMenu) {
                    updateMenu(menu.parentMenu);
                } else {
                    closeMenu();
                }
            }
        });

        if (controls.style) {
            for (let key in controls.style) {
                menuDiv.style[key] = controls.style[key];
            }
        }

        menuDiv.innerHTML = "";

        items.forEach(item => {
            if (window.location.pathname.endsWith(item.url)) {
                //Don't show current page
                return;
            }
            if (item.omit) {
                return;
            }
            let menuItem;
            if (item.url) {
                menuItem = document.createElement("a");
                menuItem.href = item.url;
            } else if (item.func) {
                menuItem = document.createElement("a");
                menuItem.href = "javascript:void(0)";
                menuItem.onclick = e => {
                    if (item.func(item, menu)) {
                        closeMenu();
                    }
                    secretCount = 0;
                }
            } else if (item.submenu) {
                menuItem = document.createElement("a");
                menuItem.href = "javascript:void(0)";
                menuItem.onclick = e => {
                    updateMenu({func: item.submenu, parentMenu: menu});
                    secretCount = 0;
                }
            } else {
                console.log("Invalid menu item", item);
                return;
            }
            menuItem.innerHTML = item.title + "\n\n";
            menuItem.style.cssText = `
                text-decoration: none;
                display: block;
                white-space: pre-wrap;
            `
            //menuItemDiv.appendChild(menuItem);
            menuDiv.appendChild(menuItem);
            //menuDiv.appendChild(document.createElement("br"));
            // menuDiv.onclick = e => {
            //     window.commonMenuOpen = false;
            // };
        });
    }
    return updateMenu;
}

function CbModal(func, profile) {

    if (!profile) {
        profile = {};
    }
    if (!profile.theme) {
        profile.theme = {};
    }

    let themeColor = profile.theme.themecolor ?? CbModal.themeColor ?? [127, 127, 127];
    let promptColor = CbColorMode(themeColor, 80);
    let buttonColor = CbColorMode(themeColor, 0);
    //Store theme color on function object so not needed on calls
    CbModal.themeColor = themeColor;

    if (!func) {
        return; //To just set colors
    }

    let promptDiv = document.getElementById("cbModalDiv");
    let capture = [];
    if (profile.capture) {
        if (typeof profile.capture == "string") {
            capture.push(profile.capture);
        } else {
            capture = profile.capture;
        }
    }

    if (promptDiv) {
        promptDiv.close();
        promptDiv.remove();
    }
    promptDiv = document.createElement("dialog");
    promptDiv.id = "cbModalDiv";

    promptDiv.style.cssText = `
        position: fixed;
        min-width: 50vw;
        text-align: center;
        box-shadow: grey 10px 5px 5px;
        border-style: solid;
        border-width: 1px;
        border-radius: 0.4em;
        padding: 0.5em;
        background-color: ${promptColor};
        user-select: none;
        margin-top: 2px;
        font-size: initial;
    `;

    if (profile.style) {
        for (let key in profile.style) {
            promptDiv.style[key] = profile.style[key];
        }
    }

    if (profile.title) {
        let title = document.createElement("div");
        title.innerText = profile.title;
        promptDiv.appendChild(title);
    }

    if (profile.html) {
        let html = document.createElement("div");
        html.innerHTML = profile.html;
        promptDiv.appendChild(html);
    }    

    if (profile.input == "text") {
        let inp = document.createElement("input");
        inp.style.cssText = "font-size: 120%";
        inp.type = profile.inputType ?? "text";
        inp.onclick = e => {
            func(e, profile);
            e.stopPropagation();
        }
        inp.oninput = e => {
            func(e, profile);
            e.stopPropagation();
        }
        inp.onkeydown = e => {
            if (e.key == "Enter") {
                func(new CustomEvent("Enter", {detail: {value: inp.value}}), profile);
                promptDiv.close();
            } else {
                func(e, profile);
            }
        }
        if (profile.initialValue) {
            inp.value = profile.initialValue;
            inp.click();
        }

        promptDiv.appendChild(inp);
        inp.focus();
    }

    if (profile.input == "OK") {
        let inp = document.createElement("input");
        inp.style.cssText = "font-size: 120%";
        inp.type = "button";
        inp.value = "OK";
        inp.style.backgroundColor = buttonColor;
        inp.style.borderRadius = "0.4em";
        inp.onclick = e => {
            func(e);
            promptDiv.close();
            e.stopPropagation();
        }
        promptDiv.appendChild(inp);
    }

    promptDiv.onclick = e => {
        if (func(e, profile) !== false) {
            promptDiv.close();
        }
        e.stopPropagation();
    }

    promptDiv.onclose = e => {
        func(e, profile);
    }

    promptDiv.oncancel = e => {
        func(e, profile);
    }

    document.body.appendChild(promptDiv);
    promptDiv.showModal();
}

//func is called on enter, events for every event
function CbPrompt(title, initialValue, func, events, inputType) {
    //Initial value gets a click event for events
    CbModal((e, profile) => {
        if (e.type == "Enter" && e.detail.value) {
            func(e.detail.value.trim());
        }
        if (events) {
            events(e);
        }
    }, {title: title, input: "text", initialValue, inputType});
}

//events called for every event
function CbAlert(message, events) {
    CbModal((e, profile) => {
        if (events) {
            events(e);
        }
    }, {title: message});
}

//func is called on OK click, events for every event
function CbConfirm(message, func, events) {
    CbModal((e, profile) => {
        if (e.type == "click" && e.target.type == "button") {
            func();
        }
        if (events) {
            events(e);
        }
    }, {title: message, input: "OK"});
}

//Only respond to button click
function CbWarning(message, events) {
    CbModal((e, profile) => {
        if (e.type == "click" && e.target.type != "button") {
            return false;
        }
        if (events) {
            events(e);
        }
    }, {title: message, input: "OK", style: {"background-color": "pink"}});
}

function CbColorMode(fromColorArray, percent) {
    let res = "rgb(";
    let adj = percent / 100;
    fromColorArray.forEach(primary => {
        if (adj > 0) {
            res += primary + ((255 - primary) * adj);
        } else {
            res += primary + (primary * adj); //reduce
        }
        res += ", ";
    });
    return res + "255)";
}

function CbBytes(x) {
    //modified from https://stackoverflow.com/questions/15900485/correct-way-to-convert-size-in-bytes-to-kb-mb-gb-in-javascript
    const units = ['b', 'K', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y'];
    let l = 0, n = parseInt(x, 10) || 0;
    while (n >= 1024 && ++l) {
        n = n / 1024;
    }
    return (n.toFixed(n < 10 && l > 0 ? 1 : 0) + units[l]);
}