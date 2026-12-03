---
id: 17
tags: [pandacss, css]
title: Panda CSS で borderBottom などの省略記法と borderColor を併用すると色が効かない
created_at: 2026-10-24T00:00:00+09:00
updated_at: 2026-10-24T00:00:00+09:00
related_to: []
---

# Panda CSS の border 省略記法

`css({ borderBottom: "1px solid", borderColor: "border.subtle" })` とすると、生成される atomic CSS の
順序により `border-bottom` の省略記法が `border-color` を上書きし、線が黒く太く表示される
（`border: "1px solid"` + `borderColor` の組み合わせは問題ない）。

色まで1つの値に含める。

```ts
css({ borderBottom: "1px solid token(colors.border.subtle)" });
```
