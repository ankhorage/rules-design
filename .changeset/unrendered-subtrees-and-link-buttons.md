---
'@ankhorage/rules-design': patch
---

Recognition no longer draws source subtrees which no capture displays, including elements hidden
through an ancestor. Their text, links and media stay in the UI tree behind `View.when: false`; only
subtrees without any of these are omitted. Tab panels stay under the control of `Tabs`, and
button-styled links keep their destination.
