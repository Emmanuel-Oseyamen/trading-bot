// ============================================================
// frontend/js/utils/dom.js
// Production-Grade DOM Utilities
// ============================================================

// ============================================================
// QUERY HELPERS
// ============================================================

export function $(selector, root = document) {

    return root.querySelector(selector);
}

export function $$(selector, root = document) {

    return [...root.querySelectorAll(selector)];
}

// ============================================================
// ELEMENT CREATION
// ============================================================

export function createElement(
    tag,
    options = {}
) {

    const el =
        document.createElement(tag);

    // --------------------------------------------------------
    // Class
    // --------------------------------------------------------

    if (options.className) {
        el.className = options.className;
    }

    // --------------------------------------------------------
    // ID
    // --------------------------------------------------------

    if (options.id) {
        el.id = options.id;
    }

    // --------------------------------------------------------
    // Text
    // --------------------------------------------------------

    if (options.text != null) {
        el.textContent = options.text;
    }

    // --------------------------------------------------------
    // HTML
    // --------------------------------------------------------

    if (options.html != null) {
        el.innerHTML = options.html;
    }

    // --------------------------------------------------------
    // Attributes
    // --------------------------------------------------------

    if (options.attrs) {

        Object.entries(
            options.attrs
        ).forEach(([k, v]) => {

            el.setAttribute(k, v);
        });
    }

    // --------------------------------------------------------
    // Dataset
    // --------------------------------------------------------

    if (options.dataset) {

        Object.entries(
            options.dataset
        ).forEach(([k, v]) => {

            el.dataset[k] = v;
        });
    }

    // --------------------------------------------------------
    // Styles
    // --------------------------------------------------------

    if (options.style) {

        Object.assign(
            el.style,
            options.style
        );
    }

    return el;
}

// ============================================================
// APPEND MULTIPLE
// ============================================================

export function append(
    parent,
    ...children
) {

    children.forEach((child) => {

        if (!child) return;

        parent.appendChild(child);
    });

    return parent;
}

// ============================================================
// EMPTY ELEMENT
// ============================================================

export function clear(el) {

    if (!el) return;

    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
}

// ============================================================
// SAFE TEXT
// ============================================================

export function setText(el, value) {

    if (!el) return;

    el.textContent =
        value ?? "-";
}

// ============================================================
// SAFE HTML
// ============================================================

export function setHTML(el, html) {

    if (!el) return;

    el.innerHTML =
        html ?? "";
}

// ============================================================
// RENDER TREE
// ============================================================

export function renderTree(
    container,
    items = [],
    renderer = null
) {

    if (!container) {
        return;
    }

    clear(container);

    items.forEach((item) => {

        let node = null;

        if (typeof renderer === "function") {

            node = renderer(item);

        } else {

            node = createElement(
                "div",
                {
                    className: "tree-item",
                    text: JSON.stringify(
                        item,
                        null,
                        2
                    )
                }
            );
        }

        if (node) {

            container.appendChild(node);
        }
    });
}

// ============================================================
// CLASS HELPERS
// ============================================================

export function addClass(
    el,
    ...classes
) {

    if (!el) return;

    el.classList.add(...classes);
}

export function removeClass(
    el,
    ...classes
) {

    if (!el) return;

    el.classList.remove(...classes);
}

export function toggleClass(
    el,
    className,
    force
) {

    if (!el) return;

    el.classList.toggle(
        className,
        force
    );
}

export function hasClass(
    el,
    className
) {

    if (!el) return false;

    return el.classList.contains(
        className
    );
}

// ============================================================
// SHOW / HIDE
// ============================================================

export function show(
    el,
    display = "block"
) {

    if (!el) return;

    el.style.display = display;
}

export function hide(el) {

    if (!el) return;

    el.style.display = "none";
}

// ============================================================
// TOGGLE VISIBILITY
// ============================================================

export function toggle(
    el,
    visible
) {

    if (visible) {
        show(el);
    } else {
        hide(el);
    }
}

// ============================================================
// STYLE HELPERS
// ============================================================

export function css(
    el,
    styles = {}
) {

    if (!el) return;

    Object.assign(
        el.style,
        styles
    );
}

// ============================================================
// ATTRIBUTE HELPERS
// ============================================================

export function attr(
    el,
    name,
    value
) {

    if (!el) return;

    if (value === undefined) {
        return el.getAttribute(name);
    }

    el.setAttribute(
        name,
        value
    );
}

// ============================================================
// DATASET HELPERS
// ============================================================

export function data(
    el,
    key,
    value
) {

    if (!el) return;

    if (value === undefined) {
        return el.dataset[key];
    }

    el.dataset[key] = value;
}

// ============================================================
// EVENT HELPERS
// ============================================================

export function on(
    el,
    event,
    handler,
    options
) {

    if (!el) return;

    el.addEventListener(
        event,
        handler,
        options
    );

    return () => {

        el.removeEventListener(
            event,
            handler,
            options
        );
    };
}

export function once(
    el,
    event,
    handler
) {

    return on(
        el,
        event,
        handler,
        { once: true }
    );
}

// ============================================================
// DELEGATED EVENTS
// ============================================================

export function delegate(
    parent,
    selector,
    event,
    handler
) {

    if (!parent) return;

    parent.addEventListener(
        event,
        (e) => {

            const target =
                e.target.closest(selector);

            if (!target) return;

            handler(e, target);
        }
    );
}

// ============================================================
// RAF
// ============================================================

export function nextFrame(fn) {

    return requestAnimationFrame(fn);
}

// ============================================================
// WAIT FOR ELEMENT
// ============================================================

export function waitForElement(
    selector,
    timeout = 5000
) {

    return new Promise(
        (resolve, reject) => {

            const start = Date.now();

            const interval =
                setInterval(() => {

                    const el = $(
                        selector
                    );

                    if (el) {

                        clearInterval(
                            interval
                        );

                        resolve(el);

                        return;
                    }

                    if (
                        Date.now() - start >
                        timeout
                    ) {

                        clearInterval(
                            interval
                        );

                        reject(
                            new Error(
                                `Element not found: ${selector}`
                            )
                        );
                    }

                }, 50);
        }
    );
}

// ============================================================
// SCROLL HELPERS
// ============================================================

export function scrollBottom(el) {

    if (!el) return;

    el.scrollTop =
        el.scrollHeight;
}

export function smoothScrollBottom(el) {

    if (!el) return;

    el.scrollTo({
        top: el.scrollHeight,
        behavior: "smooth"
    });
}

// ============================================================
// VIEWPORT CHECK
// ============================================================

export function inViewport(el) {

    if (!el) return false;

    const rect =
        el.getBoundingClientRect();

    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <=
            (
                window.innerHeight ||
                document.documentElement
                    .clientHeight
            ) &&
        rect.right <=
            (
                window.innerWidth ||
                document.documentElement
                    .clientWidth
            )
    );
}

// ============================================================
// COPY TO CLIPBOARD
// ============================================================

export async function copy(text) {

    try {

        await navigator.clipboard.writeText(
            text
        );

        return true;

    } catch {

        return false;
    }
}

// ============================================================
// DIMENSIONS
// ============================================================

export function rect(el) {

    if (!el) return null;

    return el.getBoundingClientRect();
}

// ============================================================
// READY
// ============================================================

export function ready(fn) {

    if (
        document.readyState ===
        "loading"
    ) {

        document.addEventListener(
            "DOMContentLoaded",
            fn
        );

    } else {

        fn();
    }
}

// ============================================================
// EXPORT DEFAULT
// ============================================================

export default {

    $,
    $$,

    createElement,

    append,
    clear,

    setText,
    setHTML,

    renderTree,

    addClass,
    removeClass,
    toggleClass,
    hasClass,

    show,
    hide,
    toggle,

    css,
    attr,
    data,

    on,
    once,
    delegate,

    nextFrame,

    waitForElement,

    scrollBottom,
    smoothScrollBottom,

    inViewport,

    copy,

    rect,

    ready
};