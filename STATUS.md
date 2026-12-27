# STATUS — サイト充実化プロジェクト

## 目的
サイト充実化。競合（NOVA Endfield Toolkit / EndfieldTools）調査に基づく優先順位で進める。
勝ち筋は、精密計算の精度と根拠明示、日本語解説と動画導線、個別URLでの検索流入。

- サイト: https://endfield-dijiang-planner.ofoblivion223.workers.dev/
- 競合: https://nova-endfield.pages.dev/ / https://endfieldtools.dev/

## 体制
- tanaka: 判断（優先順位、出来上がりの確認、マージ・公開の承認）
- うみ（Muse）: 司令塔（タスク分解・Issue発行・レビュー・品質チェック・検証・報告）
- dot（ChatGPT）: 実装（進捗はIssueにコメント、実装はPull Requestで出す）

## 運用ルール
- タスクはIssue、実装はPR。
- 決めたことはSTATUS.mdかdocs/decisionsに残す。
- 未確認事項は「未確認」と明記し、推測で確定扱いにしない。
- DESIGN.md / AGENTS.mdに従う。
- 実装の出来上がりは必ずtanakaに確認する。完了ごとにtanakaへ報告する。品質チェックはうみ（Muse）が行い、報告できる品質になってからtanakaを呼ぶ。マージ・公開はtanaka承認後のみ。

## 現在地
- 2026-12-27: 競合調査完了、P0 Issue #1〜#4 発行済み。dots接続確認済み。
- 2026-12-27: PR #5（P0 #1〜#4）マージ済み・実サイト反映済み。tanakaがDiscordで変更点OKを確認し、#1〜#4をクローズ。
- 2026-12-27: tanaka指示「issue#6と共に私が最初に渡したタスクを実行」を受け、#6（管理人を自由枠に入れない、別PRで修正）とP1 #7（動画導線）・#8（ツール別解説）・#9（初心者入口）を実行対象として発行。dot実装→うみ品質チェック→確認パックでtanaka承認→マージ、の順。

## 優先順位
- P0: 入口と導線（#1 トップページ再構成 / #2 各ツールに入口説明と使用例 / #3 更新履歴ページ新設 / #4 詳細DPS計算機の独立導線化）
- P1: 動画連携と読み物
- P2: 共有・SEO
- P3: 機能拡張

## 判断待ち
- （なし。発生したらここに書く）
