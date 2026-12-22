// 버전 숫자는 scripts/bump-version.sh 가 올린다.
const VERSION = '195';
const CACHE = `timestamp-v${VERSION}`;
const ART_CACHE = 'timestamp-art-v1';
const SHELL = [
  './',
  './index.html',
  `./styles.css?v=${VERSION}`,
  `./manifest.webmanifest?v=${VERSION}`,
  `./js/app.js?v=${VERSION}`,
  `./js/format.js?v=${VERSION}`,
  `./js/exif.js?v=${VERSION}`,
  `./js/stamp.js?v=${VERSION}`,
  `./js/db.js?v=${VERSION}`,
  `./js/meal-order.js?v=${VERSION}`,
  `./js/backup.js?v=${VERSION}`,
  `./js/album-copy.js?v=${VERSION}`,
  `./js/calendar-copy.js?v=${VERSION}`,
  `./js/calendar-stamps.js?v=${VERSION}`,
  `./js/characters.js?v=${VERSION}`,
  `./js/character-variants.js?v=${VERSION}`,
  `./js/releases.js?v=${VERSION}`,
  `./js/meal-transfer.js?v=${VERSION}`,
  `./js/meal-transfer-model.js?v=${VERSION}`,
  `./js/meal-transfer-store.js?v=${VERSION}`,
  `./js/meal-relay.js?v=${VERSION}`,
  './assets/art/send/odung-v1.png',
  './assets/art/send/perpeng-v1.png',
  './assets/art/send/samgun-v1.png',
  './assets/art/birthday/samgun-surprise-v2.png',
  './assets/mascots/samgun-camera-v1.png',
  ...['summary', 'pt', 'solo', 'fullbody', 'running', 'stairs', 'strength', 'chest', 'arms'].map(pose => `./assets/poses/samgun-${pose}.png`),
  './assets/mascots/samgun-calendar-face-v1.png',
  './assets/art/samgun-hero.png',
  './assets/art/samgun-empty.png',
  './assets/art/stamp/samgun-smile.png',
  './assets/mascots/odung-camera-v3.png',
  './assets/mascots/perpeng-camera-v3.png',
  './assets/poses/odung-fullbody.png',
  './assets/poses/odung-pt.png',
  './assets/poses/odung-running.png',
  './assets/poses/odung-solo.png',
  './assets/poses/odung-stairs.png',
  './assets/poses/odung-strength.png',
  './assets/poses/odung-summary.png',
  './assets/poses/perpeng-arms.png',
  './assets/poses/perpeng-chest.png',
  './assets/poses/perpeng-fullbody.png',
  './assets/poses/perpeng-pt.png',
  './assets/poses/perpeng-running.png',
  './assets/poses/perpeng-solo.png',
  './assets/poses/perpeng-stairs.png',
  './assets/poses/perpeng-summary.png',
  './assets/mascots/odung-calendar-face-v7.png',
  './assets/mascots/perpeng-calendar-face-v4.png',
  './assets/art/odung-hero.png',
  './assets/art/perpeng-hero.png',
  './assets/art/odung-empty.png',
  './assets/art/perpeng-empty.png',
  './assets/art/seal-ring-rough.png',
  './assets/art/seal-disc-rough.png',
  './assets/art/calendar/ink-grain-v1.svg',
  './assets/art/birthday/cake-mark-v1.svg',
  './assets/art/christmas/tree-mark-v1.png',
  './assets/art/christmas/tree-mark-eve-v1.png',
  ...['odung', 'perpeng', 'samgun'].flatMap(who => [`${who}-stamp`, `breakfast-${who}`, `lunch-${who}`, `dinner-${who}`]).map(name => `./assets/art/christmas/${name}-v1.png`),
  ...['breakfast', 'lunch', 'dinner', 'snack'].map(meal => `./assets/art/christmas/slot-${meal}-v1.png`),
  ...['breakfast', 'lunch', 'dinner'].map(meal => `./assets/art/christmas/gift-${meal}-v1.png`),
  ...['odung', 'perpeng', 'samgun'].flatMap(who => [
    `./assets/art/birthday/${who}-cake-v1.png`,
    `./assets/art/birthday/${who}-stamp-v1.png`,
  ]),
  ...['breakfast', 'lunch', 'dinner', 'snack'].map(meal => `./assets/art/birthday/slot-${meal}-v1.png`),
  ...Object.entries({ odung: { complete: 4, miss: 3 }, perpeng: { complete: 2, miss: 1 }, samgun: { complete: 1, miss: 1 } }).flatMap(([who, version]) => [
    ...['breakfast', 'lunch', 'dinner', 'full', 'snack'].map((m) => `./assets/art/meal/${who}-${m}.png`),
    ...['smile', 'wink'].map((f) => `./assets/art/calendar/${who}-complete-${f}-v${version.complete}.png`),
    `./assets/art/calendar/${who}-incomplete-v${version.miss}.png`,
  ]),
  ...['breakfast', 'lunch', 'dinner', 'snack', 'snack-2'].map((m) => `./assets/art/slot/${m}.png`),
  './assets/art/album/odung.png',
  './assets/art/album/perpeng.png',
  './assets/art/album/samgun.png',
  ...Object.entries({
    odung: ['onigiri', 'bread', 'strawberry', 'pancake', 'croissant', 'peach', 'grapes', 'steamed-bun', 'omurice', 'sushi', 'avocado-toast', 'watermelon', 'corn'],
    perpeng: ['noodle', 'egg', 'icecream', 'dumpling', 'sweet-potato', 'bagel', 'cherries', 'pizza', 'pumpkin-soup', 'orange', 'macaron', 'sandwich', 'cookie'],
    samgun: ['gimbap', 'hotdog', 'tteokbokki', 'bungeoppang', 'waffle', 'donut', 'salad', 'yogurt', 'chicken-skewer', 'apple', 'blueberry', 'kiwi', 'chestnut'],
  }).flatMap(([family, foods]) => foods.map(food => `./assets/art/fill/${family}-${food}-v1.png`)),
  `./assets/icons/icon-192.png?v=${VERSION}`,
  `./assets/icons/apple-touch-icon.png?v=${VERSION}`,
];

// 그림 내용 지문. scripts/art-hashes.mjs가 배포 때(bump-version.sh) 채운다. 손으로 고치지 않는다.
const ART_HASH = {
  'assets/art/album/odung.png': '04ebdeb66f0e',
  'assets/art/album/perpeng.png': 'badc585df962',
  'assets/art/album/samgun.png': '75f386f89af5',
  'assets/art/birthday/cake-mark-v1.svg': 'a6f381fe7fb1',
  'assets/art/birthday/odung-cake-v1.png': '7c54a7563711',
  'assets/art/birthday/odung-stamp-v1.png': '74e3857d5163',
  'assets/art/birthday/perpeng-cake-v1.png': '986b952ccea5',
  'assets/art/birthday/perpeng-stamp-v1.png': '5016d23bc34c',
  'assets/art/birthday/samgun-cake-v1.png': 'b058b78614e1',
  'assets/art/birthday/samgun-stamp-v1.png': '80495e8741b4',
  'assets/art/birthday/samgun-surprise-v1.png': 'e7470c724646',
  'assets/art/birthday/samgun-surprise-v2.png': 'ad99a878c286',
  'assets/art/birthday/slot-breakfast-v1.png': 'd5f18bb21fd7',
  'assets/art/birthday/slot-dinner-v1.png': '3be5e710ad15',
  'assets/art/birthday/slot-lunch-v1.png': '7f5a231a9e15',
  'assets/art/birthday/slot-snack-v1.png': '07c6a16aae54',
  'assets/art/calendar/ink-grain-v1.svg': '86fc0d21d7ad',
  'assets/art/calendar/odung-complete-smile-v1.png': '332406da921f',
  'assets/art/calendar/odung-complete-smile-v2.png': 'a430a1b9f1b3',
  'assets/art/calendar/odung-complete-smile-v3.png': '7e091b275c4d',
  'assets/art/calendar/odung-complete-smile-v4.png': '709b6f8c461f',
  'assets/art/calendar/odung-complete-wink-v1.png': '262ff7e9c497',
  'assets/art/calendar/odung-complete-wink-v2.png': 'c2da9da7297f',
  'assets/art/calendar/odung-complete-wink-v3.png': 'aae0fad1566d',
  'assets/art/calendar/odung-complete-wink-v4.png': '08aa1228bcfe',
  'assets/art/calendar/odung-incomplete-v1.png': 'af09555df60c',
  'assets/art/calendar/odung-incomplete-v2.png': '8898fabefe3e',
  'assets/art/calendar/odung-incomplete-v3.png': 'aff77784d7bd',
  'assets/art/calendar/odung-thumb-v1.png': '70bd6a0de2d0',
  'assets/art/calendar/perpeng-complete-smile-v1.png': 'e89f64b3ab1a',
  'assets/art/calendar/perpeng-complete-smile-v2.png': '46cd735a3c00',
  'assets/art/calendar/perpeng-complete-wink-v1.png': '401f0a8e46ad',
  'assets/art/calendar/perpeng-complete-wink-v2.png': 'a2b9e77d4765',
  'assets/art/calendar/perpeng-incomplete-v1.png': 'd65bc70fa773',
  'assets/art/calendar/perpeng-thumb-v1.png': '31a5a1d2e159',
  'assets/art/calendar/samgun-complete-smile-v1.png': '99a9d78c343c',
  'assets/art/calendar/samgun-complete-wink-v1.png': '5e34e99af58d',
  'assets/art/calendar/samgun-incomplete-v1.png': 'cf31614f9628',
  'assets/art/christmas/breakfast-odung-v1.png': 'acdec6a71c2f',
  'assets/art/christmas/breakfast-perpeng-v1.png': '6980214bae9d',
  'assets/art/christmas/breakfast-samgun-v1.png': '0dcc3d342809',
  'assets/art/christmas/dinner-odung-v1.png': 'a045f8e3f002',
  'assets/art/christmas/dinner-perpeng-v1.png': 'ade2280a934a',
  'assets/art/christmas/dinner-samgun-v1.png': '2828481c6af9',
  'assets/art/christmas/gift-breakfast-v1.png': 'd9bfcf13d5c2',
  'assets/art/christmas/gift-dinner-v1.png': '9255ae6f407f',
  'assets/art/christmas/gift-lunch-v1.png': '142f9c3de031',
  'assets/art/christmas/lunch-odung-v1.png': '86f6efa746fc',
  'assets/art/christmas/lunch-perpeng-v1.png': '4682060f3c54',
  'assets/art/christmas/lunch-samgun-v1.png': '2c3de88663c8',
  'assets/art/christmas/odung-stamp-v1.png': '179117644052',
  'assets/art/christmas/perpeng-stamp-v1.png': '788fb892a6a2',
  'assets/art/christmas/samgun-stamp-v1.png': '3a33b2c5aa3a',
  'assets/art/christmas/slot-breakfast-v1.png': 'a165daacb39d',
  'assets/art/christmas/slot-dinner-v1.png': '9ef2ba1f0928',
  'assets/art/christmas/slot-lunch-v1.png': 'd97a43a16edb',
  'assets/art/christmas/slot-snack-v1.png': '42c98811a690',
  'assets/art/christmas/tree-mark-eve-v1.png': '88c20bc5ed8b',
  'assets/art/christmas/tree-mark-v1.png': '30702cdc4f5a',
  'assets/art/fill/odung-avocado-toast-v1.png': 'fbb0669da29d',
  'assets/art/fill/odung-bread-v1.png': 'fc804d7a1411',
  'assets/art/fill/odung-corn-v1.png': 'b7395d93d52a',
  'assets/art/fill/odung-croissant-v1.png': 'a34206e885c0',
  'assets/art/fill/odung-grapes-v1.png': 'cee9546ee786',
  'assets/art/fill/odung-omurice-v1.png': '0402ef26fe3b',
  'assets/art/fill/odung-onigiri-v1.png': 'e5b90a34af10',
  'assets/art/fill/odung-pancake-v1.png': 'bec8a81017fc',
  'assets/art/fill/odung-peach-v1.png': 'cf07f5000b78',
  'assets/art/fill/odung-steamed-bun-v1.png': '5dee07edfb07',
  'assets/art/fill/odung-strawberry-v1.png': '1ed21a9a28ba',
  'assets/art/fill/odung-sushi-v1.png': 'bb15efad3391',
  'assets/art/fill/odung-watermelon-v1.png': 'c359d1683777',
  'assets/art/fill/perpeng-bagel-v1.png': 'a6dd56b3866a',
  'assets/art/fill/perpeng-cherries-v1.png': 'd2b9c99a369e',
  'assets/art/fill/perpeng-cookie-v1.png': '271055d60bd1',
  'assets/art/fill/perpeng-dumpling-v1.png': '4d13eef1f6f1',
  'assets/art/fill/perpeng-egg-v1.png': '5a24bcf45250',
  'assets/art/fill/perpeng-icecream-v1.png': 'a7c0d2d76d39',
  'assets/art/fill/perpeng-macaron-v1.png': '10fe42948615',
  'assets/art/fill/perpeng-noodle-v1.png': '535032f45771',
  'assets/art/fill/perpeng-orange-v1.png': 'c5cc8516e603',
  'assets/art/fill/perpeng-pizza-v1.png': 'd8542a2cd60b',
  'assets/art/fill/perpeng-pumpkin-soup-v1.png': '61f578b281b4',
  'assets/art/fill/perpeng-sandwich-v1.png': 'd11735228e4e',
  'assets/art/fill/perpeng-sweet-potato-v1.png': '3e98275f480c',
  'assets/art/fill/samgun-apple-v1.png': 'dfb8131d7580',
  'assets/art/fill/samgun-blueberry-v1.png': '58fc12200d79',
  'assets/art/fill/samgun-bungeoppang-v1.png': '1a637e1b87fb',
  'assets/art/fill/samgun-chestnut-v1.png': '5b0231aeb503',
  'assets/art/fill/samgun-chicken-skewer-v1.png': '80de03d0a703',
  'assets/art/fill/samgun-donut-v1.png': '4ceb9b7c334b',
  'assets/art/fill/samgun-gimbap-v1.png': '8a8298ed9c42',
  'assets/art/fill/samgun-hotdog-v1.png': '2a03a8ad67e1',
  'assets/art/fill/samgun-kiwi-v1.png': '1617405cf3b1',
  'assets/art/fill/samgun-salad-v1.png': '6bebf972c011',
  'assets/art/fill/samgun-tteokbokki-v1.png': '01b65a23ab2e',
  'assets/art/fill/samgun-waffle-v1.png': 'f70099bf609f',
  'assets/art/fill/samgun-yogurt-v1.png': '16e0917d6c46',
  'assets/art/meal/odung-breakfast.png': 'aeb7030e9444',
  'assets/art/meal/odung-dinner.png': '54fd9c53dc53',
  'assets/art/meal/odung-full.png': '8179ee54c968',
  'assets/art/meal/odung-lunch.png': '3c421e4baa42',
  'assets/art/meal/odung-snack.png': 'f8b24aece774',
  'assets/art/meal/perpeng-breakfast.png': '8816c11ec72c',
  'assets/art/meal/perpeng-dinner.png': '12d674117169',
  'assets/art/meal/perpeng-full.png': '0fe8aea53f02',
  'assets/art/meal/perpeng-lunch.png': '6b7b45f49508',
  'assets/art/meal/perpeng-snack.png': '11320ad94f98',
  'assets/art/meal/samgun-breakfast.png': 'b54ffc6e86f9',
  'assets/art/meal/samgun-dinner.png': '99c9ec4c8d74',
  'assets/art/meal/samgun-full.png': '6d73ab4888c4',
  'assets/art/meal/samgun-lunch.png': '7faf2f6b22a7',
  'assets/art/meal/samgun-snack.png': '3c491f112bd4',
  'assets/art/odung-empty.png': '4b7f1405f0be',
  'assets/art/odung-hero.png': '7da9b37a04a2',
  'assets/art/perpeng-empty.png': 'ec2037a757f9',
  'assets/art/perpeng-hero.png': '29f032dca72b',
  'assets/art/samgun-empty.png': 'ad090e05960e',
  'assets/art/samgun-hero.png': '60cbc7792f92',
  'assets/art/seal-disc-rough.png': '303af379e529',
  'assets/art/seal-ring-rough.png': '721578cf1869',
  'assets/art/send/odung-v1.png': '9a4947b5f3f0',
  'assets/art/send/perpeng-v1.png': '7f558bcd4a23',
  'assets/art/send/samgun-v1.png': '0d67fa2e14f4',
  'assets/art/slot/breakfast.png': '8428534a9978',
  'assets/art/slot/dinner.png': 'a416362bd7f9',
  'assets/art/slot/lunch.png': '15a5bbf0219f',
  'assets/art/slot/snack-2.png': '27abc82055d5',
  'assets/art/slot/snack.png': '6c491de649ae',
  'assets/art/stamp/odung-miss-hungry.png': '86f4a110e684',
  'assets/art/stamp/odung-miss-sad.png': 'e8860ceb0416',
  'assets/art/stamp/odung-smile.png': '71e9ba2be8cf',
  'assets/art/stamp/odung-wink.png': 'b9ec1c28dd51',
  'assets/art/stamp/odung-yum.png': 'b7744cfc17d2',
  'assets/art/stamp/perpeng-miss-hungry.png': 'e926f22f126a',
  'assets/art/stamp/perpeng-miss-sad.png': '20c3da495e07',
  'assets/art/stamp/perpeng-smile.png': '7f5037c681e5',
  'assets/art/stamp/perpeng-wink.png': '74d30ca77531',
  'assets/art/stamp/perpeng-yum.png': '445075884be6',
  'assets/art/stamp/samgun-smile.png': '8b092b320d34',
  'assets/art/variants/odung-angel-v1.png': '5a2ac175a7ab',
  'assets/art/variants/odung-archer-v1.png': '3335689f04fe',
  'assets/art/variants/odung-artisan-v1.png': '2b84ad53118a',
  'assets/art/variants/odung-athena-v1.png': '5e980297ea3c',
  'assets/art/variants/odung-banana-v1.png': '9a1f00274977',
  'assets/art/variants/odung-barista-v1.png': 'e38ed9c48e29',
  'assets/art/variants/odung-baseball-v1.png': '83515c7ed967',
  'assets/art/variants/odung-basic-v1.png': '91cfabe8f0f2',
  'assets/art/variants/odung-blue-dragon-v1.png': '1c93ca267213',
  'assets/art/variants/odung-camping-v1.png': 'e35a71110420',
  'assets/art/variants/odung-casual-cap-v1.png': '469ea8997cac',
  'assets/art/variants/odung-cheerleader-v1.png': '2b7e1e894fd3',
  'assets/art/variants/odung-cherry-blossom-v1.png': '49c7a1661f78',
  'assets/art/variants/odung-communicator-v1.png': '1578c863c5c9',
  'assets/art/variants/odung-conductor-v1.png': 'a711a21766e7',
  'assets/art/variants/odung-crab-v1.png': 'cc5cf84b127c',
  'assets/art/variants/odung-deer-v1.png': '7c1e1e5b3601',
  'assets/art/variants/odung-doctor-v1.png': 'b546b5ad7a48',
  'assets/art/variants/odung-einstein-v1.png': 'e52cde77315f',
  'assets/art/variants/odung-explorer-v1.png': '5c1864ce344e',
  'assets/art/variants/odung-farewell-v1.png': '44809cb1d764',
  'assets/art/variants/odung-fishing-v1.png': '2692733e968f',
  'assets/art/variants/odung-fox-v1.png': '72c2e00f5111',
  'assets/art/variants/odung-general-v1.png': 'ada6d3d22669',
  'assets/art/variants/odung-golf-v1.png': '8904947f1d12',
  'assets/art/variants/odung-guardian-v1.png': 'c2d36fee669a',
  'assets/art/variants/odung-hades-v1.png': '6435aafd4b76',
  'assets/art/variants/odung-heart-v1.png': 'fd35edb22424',
  'assets/art/variants/odung-hero-v1.png': 'b073008bea71',
  'assets/art/variants/odung-inspector-v1.png': 'af475aa1700f',
  'assets/art/variants/odung-king-v1.png': 'c6ce9cb42934',
  'assets/art/variants/odung-lion-v1.png': '028311477923',
  'assets/art/variants/odung-mandarin-v1.png': '1c9f9e7da2cf',
  'assets/art/variants/odung-maple-v1.png': '3bc1289a6895',
  'assets/art/variants/odung-mc-v1.png': '084ece9d7502',
  'assets/art/variants/odung-mentor-v1.png': 'ddfa911de0c0',
  'assets/art/variants/odung-messenger-v1.png': 'c22e12bb0b0b',
  'assets/art/variants/odung-midnight-v1.png': '7315c2c07ba7',
  'assets/art/variants/odung-music-v1.png': 'dc197c55d684',
  'assets/art/variants/odung-orca-v1.png': '475a4e68993d',
  'assets/art/variants/odung-painter-v1.png': 'a810fb4191f4',
  'assets/art/variants/odung-peach-v1.png': '3640ec8705fa',
  'assets/art/variants/odung-phoenix-v1.png': '44842ec00b9e',
  'assets/art/variants/odung-photographer-v1.png': '25e5d41fbd6a',
  'assets/art/variants/odung-polar-white-v1.png': '1cff7883e1ca',
  'assets/art/variants/odung-poseidon-v1.png': '247b101fdea2',
  'assets/art/variants/odung-princess-v1.png': '5670857aa96e',
  'assets/art/variants/odung-puzzle-v1.png': '70dba4a78788',
  'assets/art/variants/odung-racer-v1.png': '4dd2fb1c0c22',
  'assets/art/variants/odung-runner-v1.png': 'dcd418e616d7',
  'assets/art/variants/odung-safety-v1.png': '5e87711380a3',
  'assets/art/variants/odung-sage-v1.png': '3454bbbcf75c',
  'assets/art/variants/odung-santa-v1.png': '378aecd0f2d2',
  'assets/art/variants/odung-scholar-v1.png': 'd0b52afc6b62',
  'assets/art/variants/odung-scientist-v1.png': '44a568711151',
  'assets/art/variants/odung-scooter-v1.png': '6150919cc3ec',
  'assets/art/variants/odung-shark-v1.png': 'd9c9a3ca6744',
  'assets/art/variants/odung-sheep-v1.png': 'be7827ea86e0',
  'assets/art/variants/odung-skateboard-v1.png': '58a74032da2c',
  'assets/art/variants/odung-smile-v1.png': '6508f6ff6b84',
  'assets/art/variants/odung-sphinx-v1.png': 'e0bb2124b49d',
  'assets/art/variants/odung-strategist-v1.png': '653006f98087',
  'assets/art/variants/odung-strawberry-v1.png': 'e4f0b8d1e91e',
  'assets/art/variants/odung-summer-v1.png': 'fe82b5594cc0',
  'assets/art/variants/odung-sunglasses-v1.png': 'f0be821cf905',
  'assets/art/variants/odung-tennis-v1.png': '34965a784f3b',
  'assets/art/variants/odung-thoughtful-v1.png': '31bac8aef657',
  'assets/art/variants/odung-tired-v1.png': 'b7a3bcb957f9',
  'assets/art/variants/odung-turtle-v1.png': 'dd86ff51a61a',
  'assets/art/variants/odung-unicorn-v1.png': '08d05a7017cf',
  'assets/art/variants/odung-wizard-v1.png': '079f3aad2878',
  'assets/art/variants/odung-zeus-v1.png': '107082b0a880',
  'assets/art/variants/perpeng-angel-v1.png': 'c45e70468d00',
  'assets/art/variants/perpeng-archer-v1.png': '724ad942d713',
  'assets/art/variants/perpeng-artisan-v1.png': '9e9d9953b682',
  'assets/art/variants/perpeng-athena-v1.png': '5c3a1ef3e738',
  'assets/art/variants/perpeng-banana-v1.png': '036f6390aa6c',
  'assets/art/variants/perpeng-barista-v1.png': 'e8b42c43f0be',
  'assets/art/variants/perpeng-baseball-v1.png': 'df4ec20e9204',
  'assets/art/variants/perpeng-basic-v1.png': '30e070265d3a',
  'assets/art/variants/perpeng-blue-dragon-v1.png': '548e1c92da83',
  'assets/art/variants/perpeng-camping-v1.png': '3e9b749332fc',
  'assets/art/variants/perpeng-casual-cap-v1.png': 'f15168c68bad',
  'assets/art/variants/perpeng-cheerleader-v1.png': '9f07cba0a00f',
  'assets/art/variants/perpeng-cherry-blossom-v1.png': '887362c69034',
  'assets/art/variants/perpeng-communicator-v1.png': '327bf9baf7be',
  'assets/art/variants/perpeng-conductor-v1.png': '0f286b7889d8',
  'assets/art/variants/perpeng-crab-v1.png': 'd8dcd044b9b7',
  'assets/art/variants/perpeng-deer-v1.png': '528385256f93',
  'assets/art/variants/perpeng-doctor-v1.png': '7bf72eb7744d',
  'assets/art/variants/perpeng-einstein-v1.png': '063e20edb9e4',
  'assets/art/variants/perpeng-explorer-v1.png': 'e3766c66b9e2',
  'assets/art/variants/perpeng-farewell-v1.png': 'c0e2aca6494a',
  'assets/art/variants/perpeng-fishing-v1.png': '1bcd6ed1e586',
  'assets/art/variants/perpeng-fox-v1.png': '442c9c829f94',
  'assets/art/variants/perpeng-general-v1.png': 'a069d891e38b',
  'assets/art/variants/perpeng-golf-v1.png': 'f82ad162feed',
  'assets/art/variants/perpeng-guardian-v1.png': 'd4fa0febe0cc',
  'assets/art/variants/perpeng-hades-v1.png': '40138b5329a4',
  'assets/art/variants/perpeng-heart-v1.png': '08901e2fbf39',
  'assets/art/variants/perpeng-hero-v1.png': '20d2f1401f19',
  'assets/art/variants/perpeng-inspector-v1.png': '471881d9c81f',
  'assets/art/variants/perpeng-king-v1.png': 'b8d9e09cddb0',
  'assets/art/variants/perpeng-lion-v1.png': '2fa7f10c4354',
  'assets/art/variants/perpeng-mandarin-v1.png': '340e78684aad',
  'assets/art/variants/perpeng-maple-v1.png': '99d8c632aca2',
  'assets/art/variants/perpeng-mc-v1.png': 'bcb965779a47',
  'assets/art/variants/perpeng-mentor-v1.png': 'ce4fcc138c09',
  'assets/art/variants/perpeng-messenger-v1.png': 'fcaf6a4d45b8',
  'assets/art/variants/perpeng-midnight-v1.png': 'e68b2dbc55ca',
  'assets/art/variants/perpeng-music-v1.png': 'd36cb11e03b9',
  'assets/art/variants/perpeng-orca-v1.png': 'c5465ee7e5a7',
  'assets/art/variants/perpeng-painter-v1.png': 'c35f83be8ad3',
  'assets/art/variants/perpeng-peach-v1.png': 'a41fa34d8986',
  'assets/art/variants/perpeng-phoenix-v1.png': '40e994278ca5',
  'assets/art/variants/perpeng-photographer-v1.png': 'b8f1e4f09725',
  'assets/art/variants/perpeng-polar-white-v1.png': 'ab2e598dcd6c',
  'assets/art/variants/perpeng-poseidon-v1.png': '36a62408eb2d',
  'assets/art/variants/perpeng-princess-v1.png': '6e950c1e299b',
  'assets/art/variants/perpeng-puzzle-v1.png': '67769f4caca5',
  'assets/art/variants/perpeng-racer-v1.png': '3e58c6598282',
  'assets/art/variants/perpeng-runner-v1.png': '9323c15e96a6',
  'assets/art/variants/perpeng-safety-v1.png': 'acc435fbd5ac',
  'assets/art/variants/perpeng-sage-v1.png': 'a531536a6fb9',
  'assets/art/variants/perpeng-santa-v1.png': 'c202523caa49',
  'assets/art/variants/perpeng-scholar-v1.png': '8e24e216f827',
  'assets/art/variants/perpeng-scientist-v1.png': 'ce69921ca248',
  'assets/art/variants/perpeng-scooter-v1.png': '37c3011e1c15',
  'assets/art/variants/perpeng-shark-v1.png': 'c372c94d25f1',
  'assets/art/variants/perpeng-sheep-v1.png': 'd97b54fecee8',
  'assets/art/variants/perpeng-skateboard-v1.png': '69432a92db8e',
  'assets/art/variants/perpeng-smile-v1.png': 'da1d76599080',
  'assets/art/variants/perpeng-sphinx-v1.png': 'cc5d77d9d7f2',
  'assets/art/variants/perpeng-strategist-v1.png': '60e005f126e0',
  'assets/art/variants/perpeng-strawberry-v1.png': '77524092c2d6',
  'assets/art/variants/perpeng-summer-v1.png': 'f637e81b06ba',
  'assets/art/variants/perpeng-sunglasses-v1.png': 'f2e400babed1',
  'assets/art/variants/perpeng-tennis-v1.png': '36a2fa8abf3d',
  'assets/art/variants/perpeng-thoughtful-v1.png': 'bbe6a497f1d7',
  'assets/art/variants/perpeng-tired-v1.png': '9912d42aff9c',
  'assets/art/variants/perpeng-turtle-v1.png': 'd6047291cdd4',
  'assets/art/variants/perpeng-unicorn-v1.png': 'd8536e44e6d1',
  'assets/art/variants/perpeng-wizard-v1.png': '62688be05c1a',
  'assets/art/variants/perpeng-zeus-v1.png': '5dca25206b12',
  'assets/art/variants/samgun-angel-v1.png': '3d00bb35f910',
  'assets/art/variants/samgun-archer-v1.png': '6d861b39d475',
  'assets/art/variants/samgun-artisan-v1.png': '34f9ad07cfaa',
  'assets/art/variants/samgun-athena-v1.png': '4178f56207d5',
  'assets/art/variants/samgun-banana-v1.png': 'd72c80c87683',
  'assets/art/variants/samgun-barista-v1.png': '3cb7cc74497f',
  'assets/art/variants/samgun-baseball-v1.png': 'a7b2bda48653',
  'assets/art/variants/samgun-basic-v1.png': '13c1eb44980e',
  'assets/art/variants/samgun-blue-dragon-v1.png': '29117e5630e6',
  'assets/art/variants/samgun-camping-v1.png': '5ae68dd1e571',
  'assets/art/variants/samgun-casual-cap-v1.png': '3b79b90514f4',
  'assets/art/variants/samgun-cheerleader-v1.png': '715d85faece3',
  'assets/art/variants/samgun-cherry-blossom-v1.png': '9fcc49edc48c',
  'assets/art/variants/samgun-communicator-v1.png': '087f37d7f49e',
  'assets/art/variants/samgun-conductor-v1.png': '402bf6f7a4af',
  'assets/art/variants/samgun-crab-v1.png': '105feceb7a76',
  'assets/art/variants/samgun-deer-v1.png': 'a62315c99dbe',
  'assets/art/variants/samgun-doctor-v1.png': 'ddc795908072',
  'assets/art/variants/samgun-einstein-v1.png': '5350b6d6f329',
  'assets/art/variants/samgun-explorer-v1.png': 'df7357c88c98',
  'assets/art/variants/samgun-farewell-v1.png': 'b654a2096e07',
  'assets/art/variants/samgun-fishing-v1.png': 'af1b20ba3352',
  'assets/art/variants/samgun-fox-v1.png': '4f8cbc5ee8c6',
  'assets/art/variants/samgun-general-v1.png': 'abb8a66a579a',
  'assets/art/variants/samgun-golf-v1.png': '166675969d9a',
  'assets/art/variants/samgun-guardian-v1.png': '1201bb509cca',
  'assets/art/variants/samgun-hades-v1.png': '2f56f08a0b56',
  'assets/art/variants/samgun-heart-v1.png': '98da46a2892b',
  'assets/art/variants/samgun-hero-v1.png': '884b8b1970db',
  'assets/art/variants/samgun-inspector-v1.png': 'eea7b2ea252e',
  'assets/art/variants/samgun-king-v1.png': 'bb1f8166c5b9',
  'assets/art/variants/samgun-lion-v1.png': 'e5be18d7c0b6',
  'assets/art/variants/samgun-mandarin-v1.png': '350a67cf66ef',
  'assets/art/variants/samgun-maple-v1.png': 'e11755556da2',
  'assets/art/variants/samgun-mc-v1.png': 'd47e451c64c4',
  'assets/art/variants/samgun-mentor-v1.png': '5b800d0f3e7e',
  'assets/art/variants/samgun-messenger-v1.png': '31c15ed9aa26',
  'assets/art/variants/samgun-midnight-v1.png': 'b6a84c01065c',
  'assets/art/variants/samgun-music-v1.png': '3e246a88a962',
  'assets/art/variants/samgun-orca-v1.png': '815b46815ad4',
  'assets/art/variants/samgun-painter-v1.png': '9fa57f801881',
  'assets/art/variants/samgun-peach-v1.png': '1de521ac39f2',
  'assets/art/variants/samgun-phoenix-v1.png': '0f8b9749203e',
  'assets/art/variants/samgun-photographer-v1.png': 'f3c4e20535b8',
  'assets/art/variants/samgun-polar-white-v1.png': '4c0b6dc2c6d9',
  'assets/art/variants/samgun-poseidon-v1.png': '217e3a38086a',
  'assets/art/variants/samgun-princess-v1.png': '33bf53ac22a2',
  'assets/art/variants/samgun-puzzle-v1.png': '2c1b0d9cf438',
  'assets/art/variants/samgun-racer-v1.png': '6e1c515e646d',
  'assets/art/variants/samgun-runner-v1.png': '76efe93706b1',
  'assets/art/variants/samgun-safety-v1.png': 'b9828075a0ac',
  'assets/art/variants/samgun-sage-v1.png': '16efeabe31df',
  'assets/art/variants/samgun-santa-v1.png': 'a8cde3c0f12d',
  'assets/art/variants/samgun-scholar-v1.png': '41a98a312c0a',
  'assets/art/variants/samgun-scientist-v1.png': '4f633ed70d0d',
  'assets/art/variants/samgun-scooter-v1.png': 'f053d7e0cd02',
  'assets/art/variants/samgun-shark-v1.png': '8fe388353cee',
  'assets/art/variants/samgun-sheep-v1.png': 'e3f122c068b3',
  'assets/art/variants/samgun-skateboard-v1.png': '54b64121d4b3',
  'assets/art/variants/samgun-smile-v1.png': 'ebb790c771a6',
  'assets/art/variants/samgun-sphinx-v1.png': '6c9ac95ff4cb',
  'assets/art/variants/samgun-strategist-v1.png': '7c52689569ea',
  'assets/art/variants/samgun-strawberry-v1.png': '75a8ba5ddd49',
  'assets/art/variants/samgun-summer-v1.png': 'dda25a3a08e7',
  'assets/art/variants/samgun-sunglasses-v1.png': '2ac117e85643',
  'assets/art/variants/samgun-tennis-v1.png': 'be8e8894018e',
  'assets/art/variants/samgun-thoughtful-v1.png': 'fc15bfa9ec28',
  'assets/art/variants/samgun-tired-v1.png': '281fdf3495af',
  'assets/art/variants/samgun-turtle-v1.png': '220add64a4f3',
  'assets/art/variants/samgun-unicorn-v1.png': 'e1623389326c',
  'assets/art/variants/samgun-wizard-v1.png': 'c87217da8039',
  'assets/art/variants/samgun-zeus-v1.png': '46f916e7e582',
  'assets/mascots/odung-calendar-face-v7.png': '908c0f7e46eb',
  'assets/mascots/odung-camera-v2.png': '8a293f71d7e9',
  'assets/mascots/odung-camera-v3.png': '578d0ace9a04',
  'assets/mascots/perpeng-calendar-face-v4.png': 'fe62e86efc53',
  'assets/mascots/perpeng-camera-v2.png': '8ccba3d1eb32',
  'assets/mascots/perpeng-camera-v3.png': '0af9dd8b3ff9',
  'assets/mascots/samgun-calendar-face-v1.png': '39f6844a6bab',
  'assets/mascots/samgun-camera-v1.png': '3894ecf6b222',
  'assets/poses/odung-fullbody.png': '31affb22788c',
  'assets/poses/odung-pt.png': '6e2eabb384e5',
  'assets/poses/odung-running.png': 'b617c6f7ec59',
  'assets/poses/odung-solo.png': 'd92ca4201248',
  'assets/poses/odung-stairs.png': '900390a69f74',
  'assets/poses/odung-strength.png': '4b32b92ca52f',
  'assets/poses/odung-summary.png': 'f568dd98b64c',
  'assets/poses/perpeng-arms.png': '9636f9f5d737',
  'assets/poses/perpeng-chest.png': '6935058aaf8e',
  'assets/poses/perpeng-fullbody.png': '3df7900fb1c1',
  'assets/poses/perpeng-pt.png': '9bc63f8140ac',
  'assets/poses/perpeng-running.png': '13243b7afcb7',
  'assets/poses/perpeng-solo.png': 'a6fbf41aebf7',
  'assets/poses/perpeng-stairs.png': 'cffb5630ba63',
  'assets/poses/perpeng-summary.png': '1150a0a17639',
  'assets/poses/samgun-arms.png': '9eafc479e571',
  'assets/poses/samgun-chest.png': '0b7e6bfb280a',
  'assets/poses/samgun-fullbody.png': '1ef2236f1995',
  'assets/poses/samgun-pt.png': '80e77e936d97',
  'assets/poses/samgun-running.png': 'c48193195574',
  'assets/poses/samgun-solo.png': '783b9f883ee2',
  'assets/poses/samgun-stairs.png': 'b13c05970d41',
  'assets/poses/samgun-strength.png': '910378fe30f5',
  'assets/poses/samgun-summary.png': 'bd18c3c05c47',
};

// 주소에 ?v= 가 없는 assets/ 파일만 그림 캐시에 둔다. (?v= 아이콘은 버전 캐시로)
const scopePath = new URL(self.registration.scope).pathname;
const artPath = (url) => (url.origin === self.location.origin && !url.search && url.pathname.startsWith(`${scopePath}assets/`)
  ? url.pathname.slice(scopePath.length) : null);

// 지문을 응답 머리에 붙여 저장한다. 다음 배포에서 지문이 같으면 다시 받지 않는다.
async function putArt(cache, req, res, path) {
  const hash = ART_HASH[path];
  if (!hash) { await cache.put(req, res); return; }
  const headers = new Headers(res.headers);
  headers.set('x-art-hash', hash);
  await cache.put(req, new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers }));
}

// 새 캐릭터 후보도 모두 설치해 보지 않은 포즈까지 오프라인에서 사용할 수 있다.
SHELL.push(...Object.keys(ART_HASH).filter(path => path.startsWith('assets/art/variants/')).map(path => `./${path}`));

// 코드와 첫 화면은 같은 버전으로 설치. 그림은 내용(지문)이 바뀐 것만 새로 받는다.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(CACHE);
    const art = await caches.open(ART_CACHE);
    await Promise.all(SHELL.map(async (path) => {
      const req = new Request(new URL(path, self.registration.scope));
      const key = artPath(new URL(req.url));
      if (key) {
        const hit = await art.match(req);
        if (hit && (!ART_HASH[key] || hit.headers.get('x-art-hash') === ART_HASH[key])) return;
      }
      const res = await fetch(req, { cache: 'reload' });
      if (!res.ok) throw new Error(`Install failed: ${path}`);
      if (key) await putArt(art, req, res, key);
      else await shell.put(req, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 저장 중인 이전 화면도 모듈을 읽을 수 있게 바로 전 버전은 남긴다.
    const previous = `timestamp-v${Number(VERSION) - 1}`;
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => /^timestamp-v\d+$/.test(k) && ![CACHE, previous].includes(k)).map((k) => caches.delete(k)));
    // 그림 캐시 정리: 예전에 쌓인 ?v= 아이콘과 더 이상 배포하지 않는 그림. 다른 곳(글꼴 CDN) 파일은 둔다.
    const art = await caches.open(ART_CACHE);
    const shipped = Object.keys(ART_HASH).length > 0;
    await Promise.all((await art.keys()).map((req) => {
      const url = new URL(req.url);
      if (url.origin !== self.location.origin) return null;
      const stale = url.search || (shipped && !ART_HASH[artPath(url)]);
      return stale ? art.delete(req) : null;
    }));
    await self.clients.claim();
  })());
});

async function network(req, ms = 2800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin', signal: controller.signal });
    const body = await res.arrayBuffer(); // 헤더 뒤 본문이 멈추는 경우에도 같은 제한 시간을 적용
    const headers = new Headers(res.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    return new Response(body, { status: res.status, statusText: res.statusText, headers });
  } finally { clearTimeout(timer); }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && url.hostname !== 'cdn.jsdelivr.net') return;
  // 버전 확인 요청은 저장하지 않고, 실패해도 예전 HTML을 최신으로 반환하지 않는다.
  if (sameOrigin && url.searchParams.has('check')) {
    event.respondWith(network(req).catch(() => Response.error()));
    return;
  }
  event.respondWith((async () => {
    if (req.mode === 'navigate') {
      const key = new URL('index.html', self.registration.scope).href;
      const shell = await caches.open(CACHE);
      try {
        const res = await network(req);
        if (!res.ok) throw new Error('Navigation failed');
        // 다른 버전 HTML로 이 버전의 오프라인 첫 화면을 덮어쓰지 않는다.
        const html = await res.clone().text();
        if (/app\.js\?v=(\d+)/.exec(html)?.[1] === VERSION) await shell.put(key, res.clone());
        return res;
      } catch { return await shell.match(key) || Response.error(); }
    }
    const key = artPath(url);
    const cache = await caches.open(key || !sameOrigin ? ART_CACHE : CACHE);
    const hit = await cache.match(req) || await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (key && res.ok) await putArt(cache, req, res.clone(), key);
    else if (res.ok || res.type === 'opaque') await cache.put(req, res.clone());
    return res;
  })().catch(() => Response.error()));
});
