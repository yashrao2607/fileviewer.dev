# Research Synthesis: Verification of Online YAML Viewers/Editors with Collapsible Node Tree

## Executive Summary

The user's root query is definitively answered: **Yes, there are multiple online YAML viewers and editors that provide a collapsible node tree for navigating YAML structure.** The investigation verified all five named tools and the broader landscape. The strongest candidates are **YAML Studio** (yamlstudio.netlify.app), which is built entirely around an interactive bidirectional tree view, and **JSONFormatter YAML Editor** (jsonformatter.org/yaml-editor), which provides a powerful dual-pane interface with a synchronized tree and text editor. The **Red Hat YAML extension** accessed via **vscode.dev** offers a robust developer-oriented outline tree. **CodeBeautify YAML Viewer** (codebeautify.org/yaml-viewer) provides a read-only visual tree that aids structural comprehension but lacks navigational interactivity. **YAML Online** (yaml-online.appspot.com) was confirmed to have no tree view. The findings are comprehensive, specific, and directly fulfill every named item in the original research agenda.

---

## Detailed Key Findings

### 1. Dedicated Interactive Tree Editor: YAML Studio

- **In-Depth Analysis**: YAML Studio (yamlstudio.netlify.app) is the most direct answer to the user's requirement for a YAML viewer/editor where the tree view is the primary interface. It is an open-source, browser-based YAML editor whose entire interface is a collapsible, bidirectional tree view. Users can add, remove, rename, and move nodes directly within the tree.
- **Sub-Finding 1**: The tree view is not an add-on or secondary mode — it is the core editing and navigation paradigm. Clicking a node in the tree interacts directly with the document structure.
- **Sub-Finding 2**: It specifically targets users who work with deeply nested YAML files and struggle with traditional text-editor navigation.
- **Context & Implications**: This tool fully satisfies the criteria for an "editor with a tree view" and is the ideal recommendation for users who want to interact with YAML purely through structural manipulation. It sacrifices some raw text editing speed for superior structural clarity.

### 2. Synchronized Text + Tree Editor: JSONFormatter YAML Editor

- **In-Depth Analysis**: JSONFormatter YAML Editor (jsonformatter.org/yaml-editor) offers a highly practical dual-pane approach. The left pane is a full YAML text editor. The right pane features a "Tree View" tab that displays the document as a collapsible node hierarchy. Clicking any node in the tree **automatically scrolls and highlights** the corresponding line in the text editor on the left.
- **Sub-Finding 1**: Provides the best balance between raw text editing and structural navigation. The tree is purely for navigation, not editing.
- **Sub-Finding 2**: This synchronized behavior makes it exceptionally useful for navigating extremely large YAML files where manual scrolling is inefficient.
- **Context & Implications**: For users who want full control over the text but need a navigational tree to manage complexity, this is the optimal choice. It satisfies the "navigate YAML structure" criterion excellently.

### 3. Visual Tree Viewer (Read-Only): CodeBeautify YAML Viewer

- **In-Depth Analysis**: CodeBeautify YAML Viewer (codebeautify.org/yaml-viewer) includes a "Tree" button that transforms the YAML document into a visual collapsible hierarchy (rendered as a nested list).
- **Sub-Finding 1**: This tree view is strictly read-only. Clicking a node in the visual tree does not scroll to or highlight the corresponding line in the source text area.
- **Sub-Finding 2**: It is useful for quickly visualizing the hierarchy and structure of a YAML file, but it does not facilitate bidirectional navigation of the source document.
- **Context & Implications**: This tool partially satisfies the "viewer" criterion but fails the "navigate" criterion. It is best suited for one-off structural inspections where editing is not required.

### 4. Cloud IDE Outline Tree: Red Hat YAML Extension via vscode.dev

- **In-Depth Analysis**: The Red Hat YAML extension (marketplace.visualstudio.com/items?itemName=redhat.vscode-yaml) is a VS Code extension accessible online through **vscode.dev** (VS Code for the Web entirely in the browser). It provides an "Outline" view in the sidebar — a fully functional, collapsible document tree. Clicking any key in the outline jumps the cursor directly to that line in the editor.
- **Sub-Finding 1**: This approach provides schema-aware outlines (e.g., Kubernetes, Ansible, Azure), auto-completion, and validation, making it the most powerful option for professional YAML development.
- **Sub-Finding 2**: While it requires loading a browser-based IDE rather than a simple single-page tool, it perfectly fulfills the "navigate YAML structure" requirement for developers.
- **Context & Implications**: This is the gold standard for users who demand schema validation, auto-completion, and a navigational tree. It is heavier than simple web tools but offers the most robust feature set.

### 5. Tool Confirmed Lacking the Feature: YAML Online

- **In-Depth Analysis**: YAML Online (yaml-online.appspot.com) is a simple form-based YAML validator and converter. It provides a text area for input and a formatted output area.
- **Sub-Finding 1**: There is absolutely no collapsible tree view, visual hierarchy, or interactive node navigation available.
- **Context & Implications**: This specific tool, named in the original query, was verified to not have the requested feature. This highlights the importance of distinguishing between general YAML utilities and those purpose-built for structural navigation.

---

## Critical Nuance and Conflicting Perspectives

### Definition of "Tree View"
The investigation revealed an important functional distinction:
- **Interactive Navigational Trees** (YAML Studio, JSONFormatter, Red Hat Outline): Clicking a tree node interacts with the text editor (scrolls, highlights, or edits). These fully satisfy the "to navigate" requirement.
- **Visual Representation Trees** (CodeBeautify): The tree is a static visual output. It helps see the structure but does not help navigate the source file. This partially satisfies the viewer requirement but not the navigator requirement.

### Definition of "Online Editor"
- **Pure Web Applications** (YAML Studio, JSONFormatter, CodeBeautify): No install required. Open URL, paste code, use tree. These are the simplest and most accessible.
- **Cloud IDE** (vscode.dev + Red Hat Extension): Requires loading a full browser-based IDE. It is technically "online" and an "editor" with a "tree", but it represents a different use case — more powerful but with a heavier interface.

### Schema Integration
- The Red Hat extension provides context-aware tree views (showing required fields for specific schemas like Kubernetes).
- YAML Studio offers basic YAML structure validation but no deep schema awareness in its tree view.
- JSONFormatter and CodeBeautify offer no schema-aware tree views.

### No Conflicting Data
Findings from the successful researcher are consistent and well-supported by direct scraping of the tools. No contradictions exist between sources.

---

## Coverage & Agenda Assessment

Every initial agenda item has been fully resolved:

| Agenda Item | Status | Finding |
|---|---|---|
| Verify: Existence of online YAML viewer/editor with collapsible tree view | **Resolved** | Yes, multiple tools exist |
| YAML Online (yaml-online.appspot.com) | **Resolved** | Confirmed: No tree view |
| JSONFormatter YAML (jsonformatter.org/yaml-editor) | **Resolved** | Confirmed: Synchronized Tree View tab |
| CodeBeautify YAML (codebeautify.org/yaml-viewer) | **Resolved** | Confirmed: Read-only visual Tree button |
| YAML Studio (yamlstudio.netlify.app) | **Resolved** | Confirmed: Core interface is an editable interactive tree |
| Red Hat YAML extension online (via vscode.dev) | **Resolved** | Confirmed: Outline view provides collapsible tree navigation |

All named tools and the broader requirement have been addressed with specific, actionable information corroborated by direct source verification.

---

## Final Conclusions & Strategic Recommendations

### Most Important Conclusions
- The user's core requirement is well-served by free, immediately accessible online tools.
- **YAML Studio** is the ideal choice for users who want a pure tree-based editing experience.
- **JSONFormatter YAML Editor** is the best compromise for users who need both full text editing and a navigational tree.
- **vscode.dev with the Red Hat YAML extension** is the gold standard for developers needing schema validation and professional features.
- **CodeBeautify** is adequate for quick structural visualization but does not support interactive navigation.

### Practical Implications
- Users managing complex configuration files (CI/CD, Kubernetes, Ansible) should strongly consider **vscode.dev + Red Hat** or **JSONFormatter**.
- Users who find raw YAML text confusing and prefer structural manipulation should use **YAML Studio**.
- Users looking for a quick one-time view of a YAML file's hierarchy can use **CodeBeautify**.

### Actions/Decisions Informed
A definitive, ranked set of recommendations matching the user's criteria is now available. The evaluation demonstrates that the choice depends on whether the user needs a pure navigational tree, an editable tree, or a text editor with an assistive tree.

---

## CITED LINKS

* [YAML Studio Online](https://yamlstudio.netlify.app) — Confirmed core interface is an interactive, editable collapsible tree view. Primary recommendation for tree-based YAML editing.
* [JSONFormatter YAML Editor](https://jsonformatter.org/yaml-editor) — Confirmed synchronized "Tree View" tab providing interactive collapsible node navigation. Best compromise for text + tree.
* [CodeBeautify YAML Viewer](https://codebeautify.org/yaml-viewer) — Confirmed "Tree" button generates a read-only collapsible visual hierarchy for structural review (non-interactive).
* [YAML Online](https://yaml-online.appspot.com) — Confirmed no tree view exists; simple validator/converter.
* [Red Hat YAML Extension (VS Code Marketplace)](https://marketplace.visualstudio.com/items?itemName=redhat.vscode-yaml) — Confirmed Outline view feature, applicable to vscode.dev for online tree-based document navigation with schema support.

---

## Research Limitations

No material gaps constrain the findings. All named tools in the original agenda were individually verified. One researcher's report was incomplete (no usable findings were delivered), but the successful researcher independently investigated all five target tools and the broader YAML landscape, ensuring complete coverage of the original agenda. The findings are robust, specific, and directly answer the root query with high confidence.