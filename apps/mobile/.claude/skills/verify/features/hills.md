# The hills

`/` is one WebGL picture: every living panda that has a painted picture sits on the hill of its real home, in the light of the sun there now. A new fan picks one to be theirs; after that the front hill offers `我的`, `大家` and `认脸`.

## Sub-features

- `pick` shows `挑一只，做你的熊猫` until a panda is chosen with `就是它`.
- `mine` is the fan's panda, huge, its name behind it; scrolling up brings its story. Dragging sideways moves the hours.
- `all` is everyone by home. The home's name leads to its place page, `看直播` stands under it when there is a stream. `按名字找` finds by name, pinyin or place; `换个坐法` seats them by home, by age or only those known.
- `faces` shows a face (`记住了`), hides it in a crowd (`X在哪？`), and counts it as known when tapped.
- `roll` is the list of names behind the picture, for a keyboard, a screen reader, and a phone that cannot draw WebGL2.

## How to get to it (user POV)

- Open the app. A link `/pandas/<slug>` to a seated panda lands here with that panda in front.

## Driving it with e2e

- `tests/hills.e2e.ts`. The fixture publishes 和花, 萌兰 and 青宝, whose pictures ship with the app; the other fixture pandas have none and open on their own page.

## Gotchas

- Pandas are not DOM elements. Go to one by focusing its `button "<name>，<home>"` and pressing Enter, or by name search.
- The colours depend on the clock. Compare screenshots taken at the same `Date`.
- expo-gl runs its shaders on the web, on Android and on iOS through different drivers; a web pass does not prove the phones.
