# Direction — 配属管制盤
Primary language: ja-JP
Anchor type: diagram / operator portrait atlas
Design language (qualitative, not measured): light; restrained chroma; Japanese grotesk; dense; small radius; product portraits; product layout; functional motion; solid controls.
市場の測定はChromium本体が見つからないため未実施。公開内容・ページ構造と実物の資料画像から質的に判断する。見た目を測定したとは扱わない。
## Real annotated references
1. 日本・[公式おすすめ編成・育成ツール](https://endfield.gryphline.com/ja-jp/news/3836) — Taken: 所持を入力して提案→詳細、の段階を維持。ゲーム内用語で設定する。
2. 日本・[ENDFIELD SIM](https://puyuyuendmin.jp/endfield/) — Taken: 画像でキャラを発見し、フィルターを近くに置く。入力する対象と結果を分ける。
3. 海外・[Perlica.moe Ascension Planner](https://perlica.moe/planner) / [Operators](https://perlica.moe/operators) — Taken: データベースとツールが共通ナビゲーションを持つ構造。36人を画像で選択。既存画像は非公開のみ。
4. 海外・[Factorio Calculator](https://kirkmcdonald.github.io/calc.html) — Taken: 機能単位のタブ、数値優先、計算条件と結果を近くに置く。
5. 日本・[東京メトロ 豊洲駅の掲示時刻表PDF](https://www.tokyometro.jp/station/timetable/pdf/202609/Y22.pdf) — Taken: 時刻を揃えて比較、色だけに頼らず行・列ラベル。実画像を閲覧。
6. 海外・[Siemens MCP 483 USB 操作パネルの機器説明書 p.136](https://cache.industry.siemens.com/dl/files/625/109823625/att_1152152/v1/828D_pu_components_equip_man_0723_en-US.pdf#page=136) — Taken: 四角い物理操作キーと整理された機能群、重要色を少数に限定。実画像を閲覧。
1〜4は公開本文・DOM上の構成を根拠とし、同一条件のレンダーは未計測。5〜6はUI以外の実物資料（33%）。
## Remix thesis
日本の時刻表の視線の揃い方と、産業用コントロールの意味がある配色を、ゲームのロスター選択と自動編成へ組み合わせる。最初の画面には登録作業、結果は同一24時間軸の配属表。不要なイラストや装飾、ダミーの数値は使わない。
- 共通サイト名「エンドフィールド攻略ツール」。実際のページ名、版、機能ナビを分ける。未作成のリンクを置かない。
- 画像タイルは名前・所持・昇進を優先。個別配属スキルは明示的な表示切替にする。
- 計算結果: 共通24h軸、船室ごとのA/B区間と日平均、班に対応したキャラの詳細。結果は実計算のみ。
- 白色面・グレー・黄：黄=選択・実行、濃淡グレー=A/B班。警告色は警告にのみ。日本語の字形が整うNoto Sans JP/Yu Gothic/Meiryoのローカルフォント。
- Alternative: R2の大型アート見出し。今回はアクセス後すぐ計算したいプレイヤーの操作面積を奪うため不採用。
- Departure: 市場には暗色ツールもあるが、ユーザーが明色を選択済み。色は指示を優先。
- Assets: 36人の取得・権利情報はPORTRAITS.md、出典画像をデザイン素材として再公開しない。

## Review of record
- Visual: preview at 1363×936, 768px and 375px iframe dimensions; screenshot inspected. No horizontal document overflow at each width. The 375px design originally showed too few portraits; revised to three columns (two under 340px), filter controls consolidated, label reduced. Rechecked after revision.
- Functional: 36 images loaded in desktop browser; 36 selected, EIV, real optimizer result 401% rounded, five aligned rooms, 4/4 production shifts staffed; room links target validated in DOM test, explicit switching times 12:00 / 09:00 / 21:00 / 14:00 / 21:00 on tested configuration. Mobile: search Perlica → one result, skill toggle shows data, clear filter, calculate, five rows and switch times.
- Model: 36 original scenarios pass; solver/data/worker byte identical. No game-side result reproduction.
- Contrast: selected text roles and surfaces checked in contrast-pairs.txt. Not a complete WCAG audit.
- Native preview usable in desktop and responsive QA iframe. Skill's own shoot.py/crit_board.py cannot render in the terminal because local Chromium executable is absent; no automatic linter score or studio A+ claim. Qualitative register R1, clear task and true answer; no fabricated score. No cross-project history read/writes.
- Design tokens: shared production CSS tokens.css plus DTCG-style source snapshot in tokens/primitives.json. Shell in shell.css; facility and schedule UI in style.css.

## TOPページ（2026-12-25）
共通サイト名、ツール一覧、現時点で稼働する帝江号、実データの交替表サンプルを表示。未実装のツールへのリンクは置かない。TOPから帝江号へ遷移し、36人選択、401%試算、TOPへ戻り保存済み36人を確認。375px幅でも横溢れなし。画像は非公開プレビューのみ。

## ライト・ダーク切替
共通ヘッダー右にトグル。ダーク面の背景・文字・線・黄色アクセント・A/Bバーのコントラストを独立に調整。PCでTOP→ダーク→帝江号→計算401%→ライト切替→TOP→再読み込みでライト保持を確認。375pxでもダーク切替操作と横溢れなしを確認。計算ロジックは変更なし。テーマ保存は同一オリジン内のlocalStorage。

## 気球パズル（2026-12-25）
元のDaliBerr/EndBalloonPuzzleは再利用許可の表示を確認できなかったため、公開されている機能と他の公開ルール説明を参考に独自の求解器とUIを実装（コード・画像のコピーなし）。入力可能マス/固定/手動、1〜6の残り個数（固定込み選択可）、唯一解と複数解、タイムアウト区別。独立総当たり150ケース＋既知7ケースを検証。実ブラウザでTOPから遷移、入力例→唯一解判定2件、左右上下0、手動配置判定、ダークテーマ、375px横溢れなしを確認。ゲーム実機は未検証。

### 源石回路パズル

盤面、色別行列制約、ピースを独立した入力に分け、黄色のアクセントは主操作だけに使用。スクリーンショットは参照専用で、画像認識は未実装。
