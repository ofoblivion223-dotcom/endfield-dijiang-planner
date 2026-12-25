# 帝江号シフト最適化ツール

アークナイツ：エンドフィールド Ver1.7（2026年12月25日時点）向けの非公式Webツール。
手持ちオペレーター・昇進・船室配置枠・生産種類・優先度を指定し、A/Bシフトの24時間平均生産効率を最大化する候補を探索します。

## ローカル開発

Node.jsやPythonを使える環境で、フォルダをHTTPで配信します。ブラウザがWeb Workerを制限するため、index.htmlをダブルクリックするのではなく、開発サーバーを利用してください。

Windows PowerShell:
```powershell
py -m http.server 8000
```

ブラウザで http://localhost:8000 を開きます。

## GitHub Pagesへの公開

1. GitHubで新しいリポジトリ（例: endfield-dijiang-planner）を作る。
2. ZIPを解凍したファイルをリポジトリのルートにアップロードする（ZIPのままアップロードしない）。
3. Settings → Pages → Build and deployment → Deploy from a branch → main → /(root) → Save。
4. Pagesに表示されるURLへアクセス。

GitHub Freeでは公開リポジトリでPagesを利用できます。公開設定を変更する前に、ソースの公開可否を確認してください。
GitHub公式: https://docs.github.com/ja/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## ファイル構成

- index.html: 入力・結果画面、計算仕様、出典。
- style.css: レスポンシブUI。
- data.js: 配属スキルおよび36人のオペレーター情報。
- solver.js: 制約付きシフト探索。
- worker.js: Web Workerで計算。
- app.js: 入力、保存、結果表示、CSV出力。
- tests/verify.js: 配属・体力・時間の制約検証（Node.jsで実行）。
- .nojekyll: GitHub Pagesの静的ファイル配信設定。

```powershell
node tests/verify.js
```

## 計算上の限界

- 24時間周期、整数時間、共通開始時刻、所持オペレーターの重複禁止をモデル化。
- 基礎勤務50,000秒・基礎休憩30,000秒。消耗軽減・回復上昇加算、実際の指揮中枢の時間に応じて回復量を区切る。
- 全体の配置は複数回のヒューリスティック探索。数学的な最適解を常に保証しない。
- 個別手がかり出現確率、種不足、生産枠の上限到達、フレンド支援、ゲーム内の端数処理は目的関数に含めない。
- ゲーム内の実測による全編成の長時間検証は未実施。
- オペレーターの所持状態はブラウザlocalStorageに保存する。サイトに送信する実装はない。
- GitHubへの公開・ライセンス指定は所有者自身が決めること。画像・ゲームファイルは同梱していない。

## 出典

- [公式バージョンアップデート「丹青渡」](https://endfield.gryphline.com/ja-jp/news/9560)
- [配属スキルと船室データ](https://yuanaruru.com/endfield-wiki/systems/dijiang/)
- [公開ゲームデータのバックアップ](https://github.com/rmxlinux/EndfieldData)
- [Homura氏のシフト研究](https://note.com/tkmed4/n/n00c3a01cf2ad)
- [英語圏の体力・生産効率検証](https://www.reddit.com/r/Endfield/comments/1xbxgv0/optimal_dijang_shift_rotation_guide_aka_how_to_be/)
