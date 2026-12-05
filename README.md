# SHOGILAB2

AIと一緒に将棋を学ぶWebアプリ。既存SHOGI LABとは独立した新規プロジェクトです。

## 現在の実装 (v0.12.0)

- React + TypeScript + Vite の新規構成
- レスポンシブな対局画面
- 盤上の駒の選択と合法移動
- 成り・不成の選択
- 持ち駒の表示と駒打ち
- 二歩、行き所のない駒、王手放置、打ち歩詰めの禁止
- 王手・詰み・局面4回反復の検出
- 一手戻す・待った・初期局面へ戻す
- 日本語簡易棋譜、SFEN生成、USI指し手表記
- 先手・後手別の棋力 / 戦法 / 囲い / ヒント設定UI
- 対局状態と設定のlocalStorage保存・再読み込み時の復元
- Vercel用COOP / COEPヘッダー設定
- USI `info` / `bestmove` の解析器
- Web Workerを使うUSI通信クライアント
- USI初期化 (`usi` → `usiok` → `isready` → `readyok`) の状態管理
- SFENを送信して `go movetime` で解析する接続フロー
- エンジン未配置時に未接続・エラーを正しく表示する処理
- ブラウザのWebAssembly / SIMD / Worker / 共有メモリ対応状況の実行時診断
- CPUコア数・取得可能な端末メモリ目安を使ったWASMビルド構成の推奨表示（実エンジンの実行可否を保証するものではありません）
- Worker側で実行環境を再検出し、対応するエンジンビルド専用アダプターのパスを選択する処理（baseline / SIMD single / SIMD threads）

## 重要: 未実装・制限

- 千日手のうち連続王手による反則負け判定は未実装（現状は同一局面4回を千日手として扱う）。
- 棋譜の外部ファイル入出力・任意手数へのジャンプは未実装。
- 実行環境に応じたプロファイル別アダプターパス選択は実装済みだが、実際のYaneuraOu WASM本体とアダプターは未同梱。USI通信層と候補手表示は実装済みだが、実エンジン接続・bestmove取得は未検証。
- エンジン未配置時は、端末に選ばれたプロファイル別の `/engines/yaneuraou/<profile>/adapter.js` が見つからず、接続エラーになる。接続済みを偽装しない。
- 日本語の自然文による局面解説は未実装。候補手の合法性照合と盤面上の推奨手表示はv0.4.0で実装。
- 棋力・戦法・囲いの設定はUIにあり、エンジン探索への反映は未実装。
- 実際のiPad Safari実機テストは未実施。

## 開発環境
- Node.js 20.19+ または 22.12+
- npm

```bash
npm install
npm run dev
```

## ビルド

```bash
npm run typecheck
npm run test:rules
npm run test:usi
npm run build
npm run preview
```

## Vercel
GitHubにこのフォルダの内容を新規リポジトリとして登録し、VercelでFramework PresetをVite、Build Commandを `npm run build`、Output Directoryを `dist` に設定します。

`vercel.json` ではCOOP/COEPを設定しています。クロスオリジンリソースを追加する場合はCOEPの影響を確認してください。ヘッダー設定はWASMマルチスレッド動作を保証するものではありません。

## エンジン選定メモ
`arashigaoka/YaneuraOu.wasm` のREADMEはCOOP/COEP、WASM SIMDを要求し、Chrome 91以降とFirefox Nightlyを記載しています。Safariの対応を確認できないため、現時点では本体バイナリを同梱せず、Safari実機検証を採用条件としています。GPLv3のソース提供・派生物配布条件も確認が必要です。

将棋ルールライブラリも、合法手・打ち歩詰め・千日手の仕様とライセンスを検証してから固定します。

## v0.2.0 — 将棋ルール基礎

- 盤上の駒の選択と合法移動
- 成り・不成の選択
- 持ち駒の表示と駒打ち
- 二歩、行き所のない駒、王手放置の禁止
- 打ち歩詰めの禁止判定
- 一手戻す・待った・初期局面へ戻す
- 日本語簡易棋譜、SFEN生成
- 王手・詰み・局面4回反復の検出
- 対局状態のlocalStorage保存

### 現時点の制限

- 千日手のうち連続王手による反則負け判定は未実装（4回反復を千日手として表示）。
- 棋譜の外部ファイル入出力・任意手数へのジャンプは未実装。
- 対局状態と設定はlocalStorageへ保存し、再読み込み時に復元する。
- AIエンジンは未接続。評価値や推奨手を偽装表示しない。
- 開発実行環境でnpm依存パッケージの取得がネットワークタイムアウトとなったため、Reactアプリ全体のビルドは未確認。将棋ルールのTypeScript単体コンパイルとNode.jsでのテストは成功。


## v0.4.0 — USI通信基盤

- USI `info` 行から深度・時間・nodes・評価値・PVを解析
- `bestmove` / `ponder` を解析
- Web Worker上でエンジンの状態を管理
- `usi` / `isready` の初期化フロー
- SFEN送信と `go movetime` の発行
- UIに接続・切断・再解析操作と解析情報表示を追加
- エンジン本体がない場合はエラーを表示し、接続済みと偽装しない

### エンジンについて

この版にはYaneuraOuのWASMバイナリを含めていません。歴史的な `@mizarjp/yaneuraou.k-p@7.6.3-alpha.0` はnpm上でGPL-3.0、最終公開が約4年前と表示されています。関連WASM READMEではCOOP/COEPとWASM SIMDが必要で、ブラウザ欄はChrome 91以降とFirefox Nightlyを挙げていますが、iPad Safari対応は確認できません。したがって、この版では自動採用せず、Safari対応を確認できるエンジンビルドとアダプターを別途検証します。

参照：
- https://www.npmjs.com/package/@mizarjp/yaneuraou.k-p
- https://github.com/mizar/YaneuraOu.wasm
- https://github.com/yaneurao/YaneuraOu

アダプターの必要な契約は `public/engines/yaneuraou/README.md` に記載しています。実エンジンの標準出力から受け取った `usiok` / `readyok` を使用し、アダプター側で応答を捏造してはいけません。

### v0.4.0 テスト結果

- `npm run test:usi`: 成功（info / bestmove / score parser）
- `npm run test:rules`: 成功（既存ルールテスト）
- Worker + USI parser の独立TypeScript検査: 成功
- Reactアプリ全体の本番ビルド: 未確認（この実行環境にReact等の依存パッケージがなく、npm取得もタイムアウト）
- 実エンジン接続・PC / iPad Safari実機試験: 未実施（エンジン本体未同梱）


## v0.4.0 変更点

- USIの `bestmove` を現在局面の合法手一覧と照合し、合法手に一致する場合だけ盤面上に推奨手を表示します。形式不正・非合法・現在局面と不一致の候補は表示しません。
- AI解析の局面キーを保持し、`bestmove` 後に同じ局面を自動で再解析してしまう問題を防止しました。解析中に局面が変わった場合は旧解析を停止し、古い局面の解析結果を新しい盤面へ誤表示しないようにしました。手番・局面・ヒント設定が変わった場合は必要に応じて解析を更新します。
- エンジン読み込み中に切断された場合、遅れて完了した初期化が勝手に接続状態へ戻さないよう接続トークンで制御します。
- 推奨手の移動元・移動先を盤面上で金色表示します。

### エンジン導入に関する重要事項

このバージョンにもYaneuraOuのWASM本体・評価ファイル・実アダプターは含まれていません。従って、実際のAI解析が動く完成版ではなく、実エンジンを安全に接続するための統合部分を改善した段階です。過去に公開されたYaneuraOu.wasmの説明ではWASM SIMDとCOOP/COEPヘッダーが必要とされ、対応ブラウザーもChrome/Firefox中心に記載されています。Safari/iPadで動作すると確認できていないため、Safari対応を保証するエンジンとして採用していません。参考: [YaneuraOu.wasm README](https://github.com/arashigaoka/YaneuraOu.wasm)。


## v0.5.0 — ブラウザ実行環境の診断

- 起動時にWebAssembly、WebAssembly SIMD、Web Worker、SharedArrayBuffer、cross-origin isolationを検査します。
- 結果をエンジンパネルに表示し、端末・ブラウザの機能不足をエンジン本体の故障と混同しにくくしました。
- SIMD検査は小さなWebAssemblyモジュールのvalidateのみで行い、エンジンのダウンロードや実行はしません。
- 共有メモリが使えない場合は「利用不可」と表示します。これは単一スレッド版エンジンの動作を保証するものではありません。

### v0.5.0 テスト結果

- `npm test`: 成功（将棋ルール / USI parser / 実行環境診断 / Worker型検査）
- Reactアプリ全体のビルドとiPad Safari実機試験: 未確認
- 実エンジン本体・評価ファイル・アダプター: 未同梱。実解析はまだ動作しません。

参考: [YaneuraOu.wasmの要件](https://github.com/arashigaoka/YaneuraOu.wasm)、[WebAssembly SIMDのブラウザー対応](https://caniuse.com/wasm-simd)。SIMDはSafari/iOS Safari 16.4以降で対応とされていますが、個別エンジンの動作可否は別途検証が必要です。


## v0.7.0 — USIオプション検出と設定反映

- USIハンドシェイク中にエンジンが公開する `option name ... type ...` を解析して一覧化します。
- `USI_LimitStrength` / `USI_Elo` が実際に公開されている場合だけ棋力設定を送信します。棋力段級はUSI Elo値の目安に変換し、エンジンが宣言したmin/maxの範囲に収めます。
- `USI_Style` / `USI_Castle` がcomboとして公開され、選択した日本語項目が `var` に完全一致する場合だけ戦法・囲いを送信します。
- 設定送信後は `isready` / `readyok` を待ってから解析へ戻ります。未対応項目は画面に表示し、別の設定へ勝手に置き換えません。
- エンジンごとにUSIオプションは異なるため、設定反映の可否は接続したエンジンが返すoption宣言に依存します。

### v0.7.0 テスト結果

- `npm test`: 成功（将棋ルール / USI解析 / 実行環境診断 / USI option解析・設定マッピング / Worker型検査）
- Reactアプリ全体のビルド: 未確認（この環境にReact・Vite等の依存パッケージがなく、npm依存取得も利用できていません）
- 実エンジンとの実通信・iPad Safari実機試験: 未実施（実エンジン本体とアダプターは未同梱）

棋力の段級からUSI Eloへの数値はSHOGILAB2内の目安換算であり、実際の棋力を保証するものではありません。エンジン側が `USI_Elo` を公開しない場合は送信しません。



## v0.9.0 — エンジン起動待ちのタイムアウト保護

- エンジンアダプターの動的読み込みに15秒のタイムアウトを追加。
- アダプターの `create()` によるエンジン起動にも15秒のタイムアウトを追加。
- タイムアウトや初期化失敗時は接続トークンを更新し、遅れて完了した非同期処理が接続状態を復活させないように変更。
- タイムアウト処理の共通関数 `src/engine/asyncGuard.ts` と成功・失敗・時間切れを検証するテストを追加。

### v0.9.0 テスト結果

- `npm test`: 成功（将棋ルール / USI解析 / 能力検出 / USIオプション / 非同期タイムアウト / Worker型検査 / セッション状態）。
- React/Vite本番ビルド: 依存パッケージが未導入のため未確認。
- 実YaneuraOuとの通信・iPad Safari実機試験: 未実施（実エンジン本体・アダプター未同梱）。

## v0.8.0 — エンジン初期化・異常終了の堅牢化

- `usiok` は `usi` コマンド送信後に待機している場合だけ受理するように変更。
- `readyok` は `isready` を送信して応答待ちの状態にある場合だけ受理するように変更。
- USI初期化と設定反映のタイムアウトを個別に管理。
- 初期化タイムアウトやブリッジ送信エラー時はタイマー・応答待ち状態を解除し、ブリッジを閉じてエラー状態へ移行。
- 検索中以外に届いた `bestmove` を無視し、古い・不正な応答で画面状態が変わるのを防止。
- Workerの `error` / `messageerror` をアプリ側で受け取り、エラー表示へ反映。
- 切断時に検索中なら `stop` を要求してからアダプターを閉じる。検索中に `quit` を先行送信しない。

### v0.8.0 テスト結果

- `npm test`：成功（ルール、USI解析、能力検出、USIオプション、Worker型検査、セッション状態テスト）。
- React/Viteの本番ビルドは依存パッケージが未導入の環境では実行できないため、別途依存関係をインストールして確認が必要。
- 実際のYaneuraOu WASMバイナリ・アダプターは未配置。実エンジンとの通信・棋力・解析速度は未検証。

## v0.7.0 — USI検索停止の状態管理

- `stop` を送信しても、エンジンが `bestmove` を返すまでは検索中状態を維持します。
- 検索中に `position` や次の `go` が割り込まないよう、Worker側でコマンドを制限します。
- 同じ検索に対する重複 `stop` を抑制します。
- エンジンの `bestmove` を受信した時点で初めて接続済みに戻します。

この変更はUSI通信の競合を防ぐもので、実エンジンの同梱や動作確認を意味しません。


## v0.10.0 — WASM実行構成の診断

- WebAssembly / SIMD / Worker / 共有メモリの検出結果から、ベースライン単一スレッド・SIMD単一スレッド・SIMDマルチスレッドのどのビルドが必要かを判定する純粋関数を追加。
- `navigator.hardwareConcurrency` を参考にスレッド数の目安を算出し、上限を4に制限。
- `navigator.deviceMemory` が取得でき、推定値が2GB以下の場合は大きなハッシュテーブルを避ける注意を表示。値を取得できないブラウザでは推測しません。
- エンジンパネルに推奨ビルド構成と注意事項を表示。
- ビルド構成判定の単体テストを追加。

### ビルド構成に関する注意

Emscriptenのpthreadビルドは、単一スレッド版とマルチスレッド版を別々に生成する必要があり、実行時に同じWASMバイナリを自動で両対応へ切り替えることはできません。したがって、将来は少なくとも単一スレッド版とスレッド版を別アセットとして用意し、起動前に適切な方を選ぶ設計にします。現在はその選択に必要な診断までで、実バイナリや自動切り替えはまだありません。

### v0.10.0 テスト結果

- `npm test`: 成功（将棋ルール / USI解析 / 能力検出 / USIオプション / 非同期タイムアウト / 実行構成判定 / Worker型検査 / セッション状態）。
- React/Vite本番ビルド: 依存パッケージが未導入のため未確認。
- 実YaneuraOuとの通信・iPad Safari実機試験: 未実施。


## v0.11.0 — 実行環境別エンジンアセット選択

- Worker内でWASM / SIMD / SharedArrayBuffer / cross-origin isolationを再検出し、実行時に選ばれたプロファイルに対応するアダプターだけを読み込みます。
- `wasm-baseline-single`、`wasm-simd-single`、`wasm-simd-threads` をそれぞれ別のアセットディレクトリに分離しました。
- 非対応環境ではアダプターの読み込み前にエラーにします。
- 対応アダプターが存在しない場合、必要なパスを含むエラーを表示します。
- プロファイルとアダプターパスをWorkerイベントとして通知します。
- プロファイル別パスの選択テストを追加しました。

### v0.11.0 の重要な制限

これは実行時のアセット選択機構であり、YaneuraOuをWebAssemblyへビルドしたものではありません。3種類のアダプター、WASM、JSランタイム、評価ファイルは未配置です。Emscripten公式資料ではSIMDは `-msimd128` で有効化でき、Safari 16.4以降もWebAssembly SIMD対応ブラウザとして記載されていますが、個別のYaneuraOuコードがその構成でビルド・実行できることを意味しません。pthread版は共有メモリとCOOP/COEP条件も別途必要です。

参考: [Emscripten WebAssembly SIMD](https://emscripten.org/docs/porting/simd.html)、[YaneuraOu公式ビルド手順](https://github.com/yaneurao/YaneuraOu/wiki/やねうら王のビルド手順)。


## v0.12.0 — WASM移植の事前診断とビルド方針

- Emscripten / Node.js / make / YaneuraOuソースツリーの存在を確認する `scripts/check-wasm-build-env.sh` を追加。
- YaneuraOu公式ビルド手順とEmscriptenのSIMD・pthread要件を踏まえた移植チェックリストを `docs/YANEURAOU-WASM-PORTING.md` に追加。
- baseline単一スレッドを最初に移植し、SIMD、pthreadの順で追加する段階的な検証方針を明文化。
- 公式の通常ビルド手順はネイティブ環境向けであり、Emscriptenターゲットが公式に提供されているとは確認できないため、未検証のビルドコマンドやバイナリを追加していません。

### v0.12.0の制限

この版は移植の事前診断と作業手順の整備です。YaneuraOuのWASMコンパイル、USI実通信、評価ファイルの配布条件、Safari実機動作は未検証です。`npm run check:wasm-env` はツールとソースパスの存在だけを確認し、ビルド成功を保証しません。
