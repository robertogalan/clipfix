<p align="center">
  <img src="logo-256.png" alt="clipfix" width="160">
</p>

<h1 align="center">clipfix</h1>

<p align="center">
  Press Pause to paste clean text.<br>
  A one-key clipboard cleaner for Omarchy and Hyprland.
</p>

---

## Why

Text copied from a terminal or an AI chat brings junk with it: gutter bars, lines cut at the window width, em dashes, curly quotes, invisible spaces. You notice after pasting it into an email, and then you fix it by hand.

I built [AI Cleaner](https://robertogalan.github.io/ai-cleaner/) to fix that in the browser: paste, copy, go back, paste again. clipfix does the same cleaning on a key you probably never use.

What you copied:

```
▌ Here’s the plan — it’s “simple”, and this line was cut because the
▌ terminal window was narrow.
▌
▌
▌ • Copy the text
▌ • Press Pause…
```

What Pause pastes:

```
Here's the plan - it's "simple", and this line was cut because the terminal window was narrow.

- Copy the text
- Press Pause...
```

## Install

You need Hyprland with Lua config, which is what Omarchy 4 uses.

**1. Build and install the package**

```bash
git clone https://github.com/robertogalan/clipfix.git
cd clipfix/packaging
makepkg -si
```

This installs the `clipfix-paste` command and its dependencies: `nodejs`, `wl-clipboard` and `libnotify`.

**2. Bind the key**

On Omarchy, add this line to `~/.config/hypr/bindings.lua`:

```lua
o.bind("Pause", "Paste cleaned", "clipfix-paste")
```

On Hyprland without Omarchy, add this to your Lua config:

```lua
hl.bind("Pause", hl.dsp.exec_cmd("clipfix-paste"))
```

No Pause key? Any other combination works, for example `"SUPER + ALT + V"`.

## Use

1. Copy text the way you always do.
2. Press Pause where you want it.

A notification tells you what was cleaned. The clean text stays on the clipboard, so Ctrl+V pastes it too.

## What it cleans

- Gutter bars: `▌ │ ┃ > |`
- Lines broken by a narrow window, which are joined back together
- Em dashes, replaced with ` - `
- Curly quotes, `…`, `→`, `≤`, `×` and similar symbols, replaced with plain characters
- Fancy bullets `• ◦ ▪`, replaced with `-`
- Non-breaking spaces, zero-width characters, trailing and double spaces
- Shared indentation and repeated blank lines

Markdown, emoji, tables and citation markers like `[1]` are kept. Rich formatting is dropped, because the result is always plain text.

Images, copied files and password manager entries are pasted untouched. If cleaning fails, the original text is pasted and the notification says so.

Lines are joined by length, so check long code after pasting it. Ctrl+V still pastes the original if you haven't pressed Pause.

## How it works

1. Your key binding runs `clipfix-paste`.
2. It reads the clipboard with `wl-paste` and cleans the text.
3. It puts the clean text back with `wl-copy`.
4. It asks Hyprland to send the paste shortcut: Shift+Insert in terminals, Ctrl+V everywhere else.

The cleaning code in [`src/ai-cleaner.js`](src/ai-cleaner.js) is copied verbatim from the AI Cleaner page and runs with that page's default settings, so both give the same result. To pull in changes from the page:

```bash
node scripts/update-cleaner.js
```

## Privacy

Everything runs on your machine, with no network requests. Between presses clipfix stores only a hash of the last cleaned text, which stops it from cleaning the same text twice.

## Development

```bash
node --test test/clipfix.test.js
```

The tests use fake clipboard and Hyprland commands, so they leave your real clipboard alone.

## Removal

Delete the line from `bindings.lua`, then run:

```bash
sudo pacman -R clipfix
```

## Licence

MIT. See [LICENSE](LICENSE).

© 2026 Roberto Galan
