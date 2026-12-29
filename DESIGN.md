---
version: alpha
name: Endfield Tools — C2
description: "日本語の非公式攻略・計算ツール集。産業用データ分析の精密さを、無彩色＋黄色のUIで表現する。"
colors:
  primary: "#F4CB32"
  on-primary: "#242424"
  primary-hover: "#FFDD59"
  light:
    canvas: "#F4F4F4"
    surface: "#FFFFFF"
    inset: "#EDEDED"
    ink: "#242424"
    muted: "#555555"
    line: "#D0D0D0"
    control-line: "#767676"
    section: "#242424"
    on-section: "#FFFFFF"
    shift-a: "#454545"
    shift-b: "#D5D5D5"
    success: "#23633F"
    danger: "#873C20"
  dark:
    canvas: "#161616"
    surface: "#232323"
    inset: "#303030"
    ink: "#F3F3F3"
    muted: "#BFBFBF"
    line: "#484848"
    control-line: "#888888"
    section: "#383838"
    on-section: "#F6F6F6"
    shift-a: "#676767"
    shift-b: "#4F4F4F"
    success: "#A6DBB4"
    danger: "#FFD09B"
  puzzle-green: "#317A57"
  puzzle-yellow: "#E2BC3C"
  puzzle-blue: "#235C9A"
  puzzle-red: "#A63D42"
  puzzle-on-color: "#FFFFFF"
typography:
  page-title:
    fontFamily: "Noto Sans JP"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 1.35
  section-title:
    fontFamily: "Noto Sans JP"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.5
  tool-title:
    fontFamily: "Noto Sans JP"
    fontSize: 20px
    fontWeight: 750
    lineHeight: 1.4
  body:
    fontFamily: "Noto Sans JP"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Noto Sans JP"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.5
  caption:
    fontFamily: "Noto Sans JP"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
  numeric:
    fontFamily: "IBM Plex Mono"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  square: 0px
  small: 2px
  control: 4px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  section: 32px
  touch: 44px
  rail-width: 180px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.small}"
    padding: 10px 16px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-secondary-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.small}"
  button-secondary-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.small}"
  canvas-light:
    backgroundColor: "{colors.light.canvas}"
    textColor: "{colors.light.ink}"
  canvas-dark:
    backgroundColor: "{colors.dark.canvas}"
    textColor: "{colors.dark.ink}"
  panel-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.square}"
  panel-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.square}"
  section-heading-light:
    backgroundColor: "{colors.light.section}"
    textColor: "{colors.light.on-section}"
    typography: "{typography.section-title}"
  section-heading-dark:
    backgroundColor: "{colors.dark.section}"
    textColor: "{colors.dark.on-section}"
    typography: "{typography.section-title}"
  caption-light:
    backgroundColor: "{colors.light.inset}"
    textColor: "{colors.light.muted}"
    typography: "{typography.caption}"
  caption-dark:
    backgroundColor: "{colors.dark.inset}"
    textColor: "{colors.dark.muted}"
    typography: "{typography.caption}"
  shift-a-light:
    backgroundColor: "{colors.light.shift-a}"
    textColor: "{colors.light.on-section}"
  shift-b-light:
    backgroundColor: "{colors.light.shift-b}"
    textColor: "{colors.light.ink}"
  shift-a-dark:
    backgroundColor: "{colors.dark.shift-a}"
    textColor: "{colors.dark.on-section}"
  shift-b-dark:
    backgroundColor: "{colors.dark.shift-b}"
    textColor: "{colors.dark.ink}"
  success-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.success}"
  success-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.success}"
  warning-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.danger}"
  warning-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.danger}"
  divider-light:
    backgroundColor: "{colors.light.line}"
    height: 1px
  divider-dark:
    backgroundColor: "{colors.dark.line}"
    height: 1px
  input-border-light:
    backgroundColor: "{colors.light.control-line}"
    width: 1px
  input-border-dark:
    backgroundColor: "{colors.dark.control-line}"
    width: 1px
  puzzle-green:
    backgroundColor: "{colors.puzzle-green}"
    textColor: "{colors.puzzle-on-color}"
  puzzle-yellow:
    backgroundColor: "{colors.puzzle-yellow}"
    textColor: "{colors.on-primary}"
  puzzle-blue:
    backgroundColor: "{colors.puzzle-blue}"
    textColor: "{colors.puzzle-on-color}"
  puzzle-red:
    backgroundColor: "{colors.puzzle-red}"
    textColor: "{colors.puzzle-on-color}"
---

## Overview

非公式のゲーム攻略ユーティリティ。プレイヤーが必要なツールを見つけ、入力し、検証結果を理解する時間を短縮する。ゲーム公式の模倣ではなく、精密で実用的な分析ツールとして設計する。C案（工業的な情報整理）とC2案（無彩色＋黄色）はユーザー採用済み。タイポグラフィとタッチ操作の改善もユーザー承認済み。

参考の要素だけを採用する:
- [ClickHouseの分析](https://getdesign.md/clickhouse/design-md): 黄色を操作や重要ラベルに絞る考え方、明瞭な技術データの区切り。
- [Linearの分析](https://getdesign.md/linear.app/design-md): 左ナビと操作階層、密度を保つ細い境界線、落ち着いた補助色。
- [Vercelの分析](https://getdesign.md/vercel/design-md): 無彩色による明確な文字階層、余白とグリッドの整理。

## Colors

ライト・ダークの役割は一致させ、色の明暗だけをモードに応じ変更する。黄色は実行ボタン・選択状態・カテゴリー識別に限定。警告や成功は色＋文章、A/Bシフトは色＋A/Bラベル、パズル色はピース番号と併用。画像は本来の色を保持。通常テキストのコンポーネントは4.5:1以上、フォーカスや入力枠など必要な境界は3:1以上。

## Typography

日本語はNoto Sans JPを優先し、Yu Gothic UI、Meiryo、system-uiの順に代替。数値表・時間軸の英数字だけIBM Plex Mono（代替はui-monospace）を使用し、表の桁を揃える。本文16px、重要なラベル14px、補助メタデータのみ12px。見出しで極端な字間詰めをしない。Webフォントを使う場合、ライセンスとロード性能を確認し、失敗時も読めるようにする。

## Layout

PCのTOPは180px左ナビ＋最大1240pxの作業領域。ナビに実装済み各ツールの直リンクを置き、840px以下では冒頭に3列の直リンクを表示する。件数とリンクはツールカードから生成して重複更新を避ける。ツール一覧は機能説明と実際の計算例の対。アプリ内部は入力と結果の順番を優先し、TOPの左ナビを押しつけない。帝江号はロスターを絵で選択、時系列軸を共通化。気球と源石回路は盤面の正方形と入力操作、結果を優先。840px以下は単列、スマホでは左右12px（TOP560px以下、個別ツール600px以下）、主操作44px以上を目安とする。表や盤面のみに必要な局所スクロールを許可。ページ全体の横スクロールは禁止する。

Issue #15（帝江号・装備更新に先行適用）：上記のTOPおよびその他ツールの規則を維持し、この2ツールは内容の崩れる幅で別構成へ切り替える。目安は Compact（600px未満）＝縦積み、Medium（600〜1024px）＝部品に応じて2列、Expanded（1024px超）＝横並びの入力と結果・装備比較。PCは横幅を比較に使い、スマホは結論と主要操作を上に置き、詳細を折りたたむ。操作の意味・計算条件は幅で変えない。タッチ対象は44px以上を目安にし、必要に応じてコンテナクエリで部品幅に追随する。320・390・768・1024・1280pxで確認する。

## Elevation & Depth

通常面は影なし。1pxの罫線と背景面の明度で区切る。ステータスや操作の優先度の識別に不要な重なりを作らない。

## Shapes

矩形を基本にする。セクションは0px、主操作は2px、入力や小さな操作は最大4px。顔アイコンの円形やゲーム由来のピース形状は例外。

## Components

見出しバーは濃色（ダーク時は明度の違うグレー）で範囲を示す。主操作ボタンは各作業単位で1種類の黄色。補助操作は境界と文字で区別する。選択状態はaria-pressed等とチェック表示で表現する。数値は単位と前提を近くに置く。表は列見出しと右揃え数値、パズルはマスの座標・ピース番号も表示。源石回路は盤面、行・列の必要数を一つの座標系に揃え、計算ボタンを固定下部へ。小盤面は52px・スマホ44px、形状マスは44px以上を目安にする。エラー、タイムアウト、未検証、計算結果を混同しない。入力や計算データ、コピー、CSV、ローカル保存など既存の仕様を監査する。条件変更後に古い結果を出力させず、入力を破壊する操作には確認か取り消しを設ける。求解モデルと保存キーは維持する。

## Do's and Don'ts

- 実際のゲーム用語と実際の情報を使う。模擬例は表示例として区別する。
- レイアウトが同じ必要性のあるデータ行は揃えるが、宣伝用の巨大ヒーローや均一なカードの羅列は避ける。
- 紫・青のグラデーション、ガラス風ぼかし、無意味な装飾、絵文字アイコン、過度な角丸、架空の人気数値、英語だけの装飾ラベルは禁止。
- 白背景の薄い灰色文字、黄色の白文字、色だけによる状態区別を避ける。
- 見出しの順序、キーボード操作、フォーカス、押せる領域、レスポンシブ表示を確認する。
- 実装後はDESIGN.mdのlintと実ページのアクセシビリティ検査・PC/スマホの確認を分離する。
- レビュー指摘は未修正の状態で提示し、採用されたもののみ本番へ適用する。

### Issue #21：読みやすさと操作部品の整合

TOP・帝江号・装備検索に限定し、補助文字は muted と ink の混色でコントラストを高める。文字階層は維持し、11pxの補助ラベルを原則12pxへ揃える。ナビは左からサイト名、リンク、右端に配色切替。リンク先・機能・表示順は維持する。本文の折り返しは孤立行を避ける。開閉行と主要テキストリンクの操作領域は44px以上、開閉行は境界で識別できるようにする。TOPの末尾に1枚だけ残るカードは全幅にする。選択は黄色系に揃えるが、ゲームの時刻バーなど機能的な色は変更しない。計算前の空状態の内容は変更しない。
