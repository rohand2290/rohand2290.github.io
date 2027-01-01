---
island: arcade
title: Quire
eyebrow: Arcade · Tools
summary: A fast, keyboard-driven PDF reader for macOS, written in Rust.
links:
  - { label: Repo, href: "https://github.com/rohand2290/quire" }
  - { label: Download, href: "https://github.com/rohand2290/quire/releases" }
order: 0
---
Quire is a PDF reader for papers and problem sets, driven by vim-style keys. Pressing `gd` on a citation, figure, or theorem previews it without losing your place. It also has split view, a reading ruler, and highlights that export to Markdown. When a PDF changes on disk it reloads on its own, which helps with LaTeX and Typst builds.

PDFKit handles the PDFs, AppKit the window, and wgpu on Metal the drawing, so dark mode is a recolor on the GPU. The core is a state machine that takes events and returns effects and a frame to draw. That keeps most of the logic separate from macOS, so it builds and tests on any OS. CI requires 80% line coverage on those platform-independent crates.

Stack: Rust, wgpu, Metal, AppKit, PDFKit, SQLite
