// ==UserScript==
// @name        Slack: Org Protocol Capture
// @namespace   Violentmonkey Scripts
// @match       https://app.slack.com/client/*
// @grant       GM_getValue
// @grant       GM_setValue
// @grant       GM_deleteValue
// @grant       GM_registerMenuCommand
// @grant       unsafeWindow
// @version     2.0.0-beta.3
// @author      srijan
// @supportURL  https://github.com/srijan/slack_org_protocol_capture
// @description Add a button to send a slack message to org-protocol
// @license MIT
// ==/UserScript==


var observing = false;

// Settings live in the userscript manager's own storage rather than in this
// file, so editing them does not fork the script and they survive an update.
// Set them from the Violentmonkey/Tampermonkey popup menu.
const SETTINGS = {
  template: {
    key: "template",
    label: "org-protocol template key",
    // Empty means send no template parameter at all, leaving Emacs to fall
    // back on org-protocol-default-template-key.
    fallback: "",
    prompt: 'Template key to capture with, e.g. "p". Leave empty to use org-protocol-default-template-key.',
  },
  bodyFormat: {
    key: "bodyFormat",
    label: "capture body format",
    fallback: "{sender}: {message}",
    prompt: "Format of the captured body. Placeholders: {sender}, {message}, {link}.",
  },
};

function getSetting(setting) {
  // typeof, so the script still runs if it is loaded without its grants.
  if (typeof GM_getValue !== "function") {
    return setting.fallback;
  }
  const stored = GM_getValue(setting.key);
  return stored === undefined ? setting.fallback : stored;
}

function registerSettingsMenu() {
  if (typeof GM_registerMenuCommand !== "function") {
    return;
  }
  for (const setting of Object.values(SETTINGS)) {
    GM_registerMenuCommand("Set " + setting.label + "…", () => {
      const answer = prompt(setting.prompt, getSetting(setting));
      if (answer === null) {
        return;
      }
      // Storing the fallback would pin today's default in place, so clear the
      // value instead and let the script keep deciding.
      if (answer === setting.fallback) {
        GM_deleteValue(setting.key);
      } else {
        GM_setValue(setting.key, answer);
      }
    });
  }
}
registerSettingsMenu();

// Function to open URIs in either a web browser or in Slack Desktop.
function crossPlatformOpen(uri) {
    // Declaring any grant turns the sandbox on, which hides Slack's page
    // globals, so go through unsafeWindow to reach isDesktop where the manager
    // offers it. The typeof guards keep a missing global from throwing:
    // that is what made the button silently inert in Firefox before v1.2.
    const pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    // If we're in an electron environment, use open();
    if (typeof pageWindow.isDesktop === 'function' && pageWindow.isDesktop()) {
        console.log("[SLACK-ORG-PROTOCOL] Detected Slack desktop, opening with open");
        pageWindow.open(uri);
    } else if (location && typeof location.href != 'undefined') {
        console.log("[SLACK-ORG-PROTOCOL] Opening with location.href");
        location.href = uri;
    } else if (window && typeof window.open != 'undefined') {
        console.log("[SLACK-ORG-PROTOCOL] Opening with window.open");
        window.open(uri, '_blank');
    } else {
        alert("[SLACK-ORG-PROTOCOL] Cannot find a suitable API to open a URI (" + uri + "). This is a bug.");
    }
};

// Function to create and insert the button
function insertButton() {
  // Check if the button already exists to avoid duplicates
  if (isButtonPresent()) {
    console.debug("btn already present so skipping");
    return;
  }

  // Create the new button element
  const newButton = document.createElement("button");

  // Set the button classes
  newButton.classList.add(
    "c-button-unstyled",
    "c-icon_button",
    "c-icon_button--size_small",
    "c-message_actions__button",
    "c-icon_button--default",
    "custom-org-capture-button"
  );

  // Set the SVG content inside the button
  newButton.innerHTML = `
    <svg height="18" width="18" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
      viewBox="0 0 58 58" xml:space="preserve">
      <g>
        <path fill="currentColor" d="M36.293,12.121c0.391,0.391,1.023,0.391,1.414,0s0.391-1.023,0-1.414l-7.999-7.999c-0.001-0.001-0.001-0.001-0.002-0.002
          L29,2l-0.706,0.706c-0.001,0.001-0.001,0.001-0.002,0.002l-7.999,7.999c-0.391,0.391-0.391,1.023,0,1.414s1.023,0.391,1.414,0
          L28,5.828v27.586c0,0.552,0.447,1,1,1s1-0.448,1-1V5.828L36.293,12.121z"/>
        <path fill="currentColor" d="M57.981,32.676L57.53,32h-0.009l-3.583-5.381l-2.421-3.628l0.004-0.002L47.535,17H36v2h10.465l8.679,13H39v7H19v-7H2.856
          l8.679-13H22v-2H10.465L0.431,32.031l-0.014,0.001L0,32.655v0.206v0.396v19.359C0,54.482,1.519,56,3.385,56h51.23
          C56.481,56,58,54.482,58,52.616V33.239v-0.429l-0.014-0.036L57.981,32.676z"/>
      </g>
    </svg>`;

  // Set the onClick behavior
  newButton.onclick = async () => {

    const details = getCurrentMessageDetails();
    if (!details) {
      console.debug("[SLACK-ORG-PROTOCOL] nothing to capture here");
      return;
    }
    const [sender, message, link] = details;
    console.debug(sender);
    console.debug(message);
    console.debug(link);
    const captureURI = createCaptureURI(sender, message, link);
    console.debug(captureURI);

    crossPlatformOpen(captureURI);

    // TODO: Set fillColor to #1c97cc
    // Not event.target: a click landing on the icon rather than the button's
    // padding targets the <svg> or the <path> itself, and neither of those
    // contains a <path>, so the button silently stayed uncoloured.
    for (let path of newButton.getElementsByTagName('path')) {
      path.setAttribute('fill', '#1c97cc');
    }
  };

  // Find the "start_thread" button
  const laterButton = document.querySelector(
    'button[data-qa="later"]'
  );

  // Insert the new button before the "start_thread" button
  if (laterButton) {
    laterButton.parentNode.insertBefore(newButton, laterButton);
    console.debug("btn added");
  }
}

function createCaptureURI(sender, message, link) {
  // new style
  const encoded_url = encodeURIComponent(link);
  const escaped_title = escapeIt(link);
  const escaped_message = escapeIt(fillPlaceholders(getSetting(SETTINGS.bodyFormat), {
    sender: sender,
    message: message,
    link: link,
  }));
  const template = getSetting(SETTINGS.template);
  const template_param = template ? "template=" + escapeIt(template) + "&" : "";
  return "org-protocol://capture?" + template_param + "url=" + encoded_url + "&title=" + escaped_title + "&body=" + escaped_message;
}

// Replacing with a function rather than a string keeps $& and friends in a
// captured message from being read as replacement patterns.
function fillPlaceholders(format, values) {
  return format.replace(/\{(sender|message|link)\}/g, (_match, name) => values[name]);
}

// From https://github.com/sprig/org-capture-extension/blob/3911377933619a24562730dc8b353424f8809d9e/capture.js#L87
function replace_all(str, find, replace) {
  return str.replace(new RegExp(find, 'g'), replace);
}
function escapeIt(text) {
  return replace_all(
    replace_all(
      replace_all(
        encodeURIComponent(text), "[(]", escape("(")),
      "[)]", escape(")")),
    "[']" ,escape("'"));
}

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// Function to observe mutations with debounce
function observeMutations(targetNode) {
  // console.debug("observeMutations");
  const debouncedInsertButton = debounce(insertButton, 50); // 200ms debounce

  // Create a mutation observer
  const observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
      if (mutation.type === "childList" || mutation.type === "attributes") {
        const messageActionsContainer = getMessageActionsContainer();
        if (
          messageActionsContainer && !isButtonPresent()
        ) {
          debouncedInsertButton();
        }
      }
    }
  });

  // Configure the observer to watch for changes in the subtree
  observer.observe(targetNode, {
    attributes: true,
    childList: true,
    subtree: true,
  });
  observing = true;

  observeDisconnection(targetNode, observer);
}

function getMessageActionsContainer() {
  return document.querySelector(
    "div.c-message_actions__container.c-message__actions>div.c-message_actions__group"
  );
}

function getCurrentMessageDetails() {
  const hovered = document.querySelector("div.c-message_kit__hover--hovered");

  // A deleted message leaves a tombstone with no permalink behind it, and
  // nothing worth capturing.
  const timestamp = hovered && hovered.querySelector("a.c-timestamp");
  if (!timestamp) {
    return null;
  }

  // message_sender_name is on every message. The -sender span is a hidden
  // a11y label Slack only renders for the odd message (a permalink target,
  // say), so on its own it makes the button a no-op nearly everywhere.
  const senderEl =
    hovered.querySelector('[data-qa="message_sender_name"]') ||
    hovered.querySelector('span[data-qa$="-sender"]');
  // Trailing colon comes from the a11y label ("Sender:"), and createCaptureURI
  // adds its own.
  const sender = senderEl ? senderEl.innerText.trim().replace(/:$/, "") : "";

  // Block Kit messages (bots, apps) have no p-rich_text_section at all, and a
  // message built from several blocks has more than one — message-text wraps
  // the lot.
  const messageEl =
    hovered.querySelector('[data-qa="message-text"]') ||
    hovered.querySelector("div.p-rich_text_section");
  const parts = messageEl ? [extractTextWithOrgLinks(messageEl)] : [];

  // Attached files live outside the message text, so they are invisible to the
  // extraction above. Add one org link per file.
  parts.push(...extractFileLinks(hovered));

  return [sender, parts.join("\n"), timestamp.href];
}

// Photos, videos and documents render as a file block holding the file name
// and a link to it on files.slack.com.
function extractFileLinks(hovered) {
  return [...hovered.querySelectorAll('[data-qa="message_kit_files"]')].flatMap(
    (block) =>
      [...block.querySelectorAll('[data-qa="file_name"]')].map((nameEl) => {
        const anchor =
          nameEl.closest("a[href]") ||
          block.querySelector('a[href*="files.slack.com"], a[href*="/files/"]');
        const name = nameEl.innerText.trim();
        return anchor ? makeOrgLink(anchor.href, name) : name;
      })
  );
}

// innerText drops <a> hrefs, losing every hyperlink in the message. Rewrite
// links as org-mode [[url][text]] in a clone, then read innerText from the
// clone while it's attached off-screen (a detached node's innerText falls
// back to textContent and loses line breaks).
function extractTextWithOrgLinks(el) {
  const clone = el.cloneNode(true);
  for (const a of clone.querySelectorAll("a[href]")) {
    a.replaceWith(document.createTextNode(makeOrgLink(a.href, a.innerText)));
  }
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:-99999px;top:0;";
  holder.appendChild(clone);
  document.body.appendChild(holder);
  const result = holder.innerText;
  holder.remove();
  return result;
}

function makeOrgLink(url, description) {
  // Square brackets terminate an org link, so a URL containing them has to be
  // percent-encoded (Chrome leaves [ and ] intact in a.href), and a
  // description containing them gets curly braces instead, the way org-mode's
  // own link tooling does.
  const href = url.replace(/\[/g, "%5B").replace(/\]/g, "%5D");
  const text = (description || "").trim().replace(/\[/g, "{").replace(/\]/g, "}");
  return text && text !== href ? "[[" + href + "][" + text + "]]" : "[[" + href + "]]";
}

// Find the slack workspace element and add a hover event listener to start observing
async function init() {
  const slackWorkspace = await getElement("div.p-client_workspace__layout");

  if (slackWorkspace) {
    observeMutations(slackWorkspace);
  } else {
    console.error("couldnt find element");
  }
}
init();

function isButtonPresent() {
  return document.querySelector("button.custom-org-capture-button");
}

// helper menthod: get element whenever it becomes available
function getElement(selector) {
  return new Promise((resolve, reject) => {
    // Check if the element already exists
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    // Create a MutationObserver to listen for changes in the DOM
    const observer = new MutationObserver((mutations, observer) => {
      // Check for the element again within each mutation
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect(); // Stop observing
        resolve(element);
      }
    });

    // Start observing the document body for child list changes
    observer.observe(document.body, { childList: true, subtree: true });

    // Set a timeout to reject the promise if the element isn't found within 30 seconds
    const timeoutId = setTimeout(() => {
      observer.disconnect(); // Ensure to disconnect the observer to prevent memory leaks
      resolve(null); // Resolve with null instead of rejecting to indicate the timeout without throwing an error
    }, 30000); // 30 seconds

    // Ensure that if the element is found and the observer is disconnected, we also clear the timeout
    observer.takeRecords().forEach((record) => {
      clearTimeout(timeoutId);
    });
  });
}

// Function to observe the targetNode getting deleted.
// Have to observe the body node and check if targetNode still exists in the body
function observeDisconnection(targetNode, targetObserver) {
  const observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
      if (mutation.type === "childList") {
        if (observing) {
          if (!document.body.contains(targetNode)) {
            observer.takeRecords();
            observer.disconnect();
            targetObserver.takeRecords();
            targetObserver.disconnect();
            observing = false;
            init();
          }
        }
      }
    }
  });

  observer.observe(document.body, {
    attributes: false,
    childList: true,
    subtree: true,
  });
}
