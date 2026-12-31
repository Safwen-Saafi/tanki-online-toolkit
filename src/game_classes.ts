// The game's own class names our code finds its screens by (build-plan 34i), each written once, here, under a plain name. When the
// game renames one, the game update check names it (part 4 of its report, with the files that use its key), and the fix is one
// line here. A rule test (rules.test.mjs) stops a game class name being written in a code string anywhere else in src/. The
// stylesheets in extension/styles/ keep their own copies, since a stylesheet cannot read this file; the update check reads both.
// A value is the class name, or the part of it a selector matches on. dot(name) gives ".name", having(name) gives
// [class*="name"]; a selector of another shape is written where it is used.
// Plain data: the injector imports it by name, and each world's files where they use it, so each built script that needs it
// carries its own copy.

export const GAME_CLASS = {
    // ---- the start screen, the lobby and its windows ----
    mainMenu: 'MainScreenComponentStyle-blockMainMenu',
    playButton: 'MainScreenComponentStyle-buttonPlay',
    // the box round PLAY
    playBox: 'MainScreenComponentStyle-playButtonContainer',
    playDisabled: 'MainScreenComponentStyle-disabledButtonPlay',
    // the battle search's box
    searchBox: 'MatchmakingWaitComponentStyle-container',
    searchModeLabel: 'MatchmakingWaitComponentStyle-battleModeLabel',
    lobbyLoader: 'LobbyLoaderComponentStyle-container',
    // the answer box on the right: an invite, a friend who joins
    answerBox: 'NotificationViewStyle-commonBlockNotification',
    // the player's progress block on the main screen
    progress: 'UserInfoContainerStyle-containerProgressMainScreen',
    // a menu item, in the garage's category bar and in an item's tab menu alike
    menuItem: 'MenuComponentStyle-mainMenuItem',
    // the top bar: its row, its back button, the buttons on its right
    header: 'BreadcrumbsComponentStyle-headerContainer',
    backButton: 'BreadcrumbsComponentStyle-backButton',
    headerRight: 'BreadcrumbsComponentStyle-rightButtonsContainer',
    headerIcons: 'HeaderCommonStyle-icons',
    coins: 'UserScoreComponentStyle-coinsContainer',
    scorePanel: 'UserScoreComponentStyle-blockRightPanel',
    // the bottom bar and its buttons
    footer: 'FooterComponentStyle-footer',
    footerMenu: 'FooterComponentStyle-containerMenu',
    newsButton: 'FooterComponentStyle-newsButton',
    chatButton: 'FooterComponentStyle-chatButton',
    friendButton: 'FooterComponentStyle-friendButton',
    clanButton: 'FooterComponentStyle-clanButton',
    newsWindow: 'NewsComponentStyle-newsWindow',
    newsList: 'NewsComponentStyle-newsContainer',
    newsClose: 'NewsComponentStyle-closeArea',
    chatWindow: 'ChatComponentStyle-chatWindow',
    chatList: 'ChatComponentStyle-messagesContainer',
    chatRow: 'ChatComponentStyle-messageRow',
    chatName: 'ChatComponentStyle-chatUserLabel',
    chatNameBox: 'ChatComponentStyle-chatUserLabelsContainer',
    chatTime: 'ChatComponentStyle-timeContainer',
    chatClose: 'ChatComponentStyle-closeArea',
    friendOnline: 'FriendListComponentStyle-greenTextOnline',

    // ---- the battle ----
    battleCanvas: 'BattleComponentStyle-canvasContainer',
    // the box round all the battle screen's page elements
    battleHud: 'BattleHudComponentStyle-hudContainer',
    battleChat: 'BattleChatComponentStyle-container',
    // the start of the battle chat box's names (its input and the box round it)
    battleChatInput: 'BattleChatComponentStyle-input',
    battleChatInputBox: 'BattleChatComponentStyle-inputContainer',
    // the place of that box on the battle screen, there also while nobody types
    battleChatPlace: 'BattleChatComponentStyle-rootDesktop',
    // the box of the battle messages, as big as the window, and one of them
    battleNews: 'BattleMessagesComponentStyle-container',
    battleNewsLine: 'BattleMessagesComponentStyle-message',
    // a player's name and rank (the kill line's own player)
    playerNameRank: 'UserInfoContainerStyle-userNameRank',
    // ... his rank's picture, and under his name the XP numbers with their sign (the lobby's top bar has the same ones)
    rankIcon: 'UserInfoContainerStyle-titleRankIcon',
    xpText: 'UserInfoContainerStyle-containerParameterProgress',
    xpIcon: 'UserInfoContainerStyle-xpIcon',
    xpValue: 'UserInfoContainerStyle-progressValue',
    // the three buttons in the battle's top right corner, and the box of FPS and ping under them
    fullScreenButton: 'BattleHudComponentStyle-fullScreenButton',
    pauseButton: 'BattleHudComponentStyle-pauseButton',
    tabButton: 'BattleHudComponentStyle-tabButton',
    fpsBox: 'BattleHudFpsComponentStyle-container',

    // ---- the garage ----
    garage: 'GarageCommonStyle-garageContainer',
    garageTabBar: 'GarageMenuComponentStyle-garageMenuContainer',
    // an item's tab menu (Augments, Skins, Shot color)
    tabMenu: 'MenuComponentStyle-blockButtonsQECommunity',
    subMenu: 'GarageCommonStyle-subMenu',
    blurredLeftBlock: 'GarageCommonStyle-animatedBlurredLeftBlock',
    garageMain: 'MountedItemsStyle-containerBlockGarage',
    turretsHullsBlock: 'MountedItemsStyle-commonBlockForTurretsHulls',
    itemPreview: 'MountedItemsStyle-itemPreview',
    itemList: 'ListItemsComponentStyle-itemsListContainer',
    itemImage: 'GarageItemComponentStyle-mainImg',
    itemCardDescription: 'GarageItemComponentStyle-descriptionDevice',
    itemDescription: 'TanksPartComponentStyle-descriptionContainer',
    itemUpgrades: 'TanksPartComponentStyle-tankPartUpgrades',
    // the column of an item's screen (level, stats, buttons), on Turrets and Hulls as on the other tabs
    itemColumn: 'TanksPartBaseComponentStyle-blockInsideContainerItem',
    // the amount of an item (shown on the Grenades screen)
    itemAmount: 'TanksPartComponentStyle-amountItems',
    itemName: 'ItemDescriptionComponentStyle-nameItem',
    itemDescriptionBlock: 'ItemDescriptionComponentStyle-descriptionBlockDevice',
    mountButton: 'GarageTurretsAlterationsComponentStyle-mountStandardButton',
    alterationButton: 'AlterationButtonStyle-commonButton',
    // the row of cards of the Augments, Skins and Shot color tabs, and a card's parts
    cardRow: 'SkinsAndAlterationsStyle-SkinsVerticalComponent',
    cardName: 'SkinCellStyle-nameDevices',
    cardIcon: 'SkinCellStyle-iconCell',
    cardMountIcon: 'SkinCellStyle-mountIcon',
    grenadeView: 'GarageGrenadePreviewComponentStyle-view',
    protectionStats: 'GarageProtectionsComponentStyle-blockParametersProtection',
    suppliesStats: 'GarageSuppliesComponentStyle-blockStats',
    paints: 'PaintsCollectionComponentStyle-containerPaints',
    paintHeadline: 'PaintsCollectionComponentStyle-headlinePaint',
    paintFullDescription: 'PaintsCollectionComponentStyle-fullDescriptionPaint',
    paintCollection: 'PaintsCollectionComponentStyle-descriptionBlockCollection',
    paintCaption: 'PaintsCollectionComponentStyle-captionPaint',
    paintInfoBlock: 'PaintsCollectionComponentStyle-commonBlockFOrInfoAndCaptionCategory',
    paintFavourite: 'PaintsCollectionComponentStyle-favoriteIconContainer',

    // ---- the shop and the Containers screen ----
    shopGrid: 'ShopCategoryOfferSectionStyle-containerItem',
    // the first page with its strip of sections, and an open section's own page with one of five boxes of cards: the grid above, the Tankoins'
    // and the kits' grids (in each the cards are in one more box), the list of offers, the one big card
    shopPageBox: 'ShopSelectedSectionComponentStyle-commonBlock',
    shopPage: 'ShopSelectedSectionComponentStyle-scrollContainerShop',
    shopSection: 'NewShopCommonComponentStyle-commonContainer',
    shopCoinGrid: 'ShopCategoryOfferSectionStyle-containerCoin',
    shopKitGrid: 'ShopCategoryOfferSectionStyle-containerKitOffers',
    shopGridCards: '-flexStartAlignStart',
    shopOffers: 'ShopCategoryOfferSectionStyle-containerLimitOffers',
    shopBigCard: 'LargeSingleCardComponentStyle-largeCardContainer',
    // the overlay on a showcase card that cannot be bought
    shopCardTaken: 'ShowcaseItemComponentStyle-disabledBackground',
    containersScreen: 'ContainerInfoComponentStyle-lootBoxContainer',
    rewardTile: 'RewardCardComponentStyle-imageBlock',
    rewardName: 'ContainerInfoComponentStyle-rewardNameContainer',
    // the main Containers screen's tab menu (one tab per kind: Common, Rare, Epic, Legendary) and its 4 key pictures, same order
    containersNav: 'ContainersComponentStyle-navigationBlock',
    containersKeyImage: 'ContainersComponentStyle-keyImage',
    // the whole screen under its tab menu, and in it the picture box, the full width, with the strip of container pictures
    containersContent: 'ContainersComponentStyle-contentContainer',
    // the row of 3 possible rewards: empty until the server has answered, which the game asks each time the screen opens
    containersRewards: 'ContainersComponentStyle-rewards',
    // the clear layer over the pictures that takes the clicks and the wheel
    containersTouch: 'ContainersComponentStyle-sideGradients',
    containersPictures: 'ContainersComponentStyle-containersBlock',
    // the possible rewards window's rarity filters (All, then the 6 rarities) and its Q and E key boxes among them
    rewardsMenu: 'ContainerInfoComponentStyle-rewardsMenu',
    rewardsMenuHotkey: 'ContainerInfoComponentStyle-rewardsMenuHotkey',

    // ---- the Battle pass and the Elite pass: one screen of the game, drawn with two rows of rewards or one ----
    passScreen: 'QuestsChallengesComponentStyle-containerParametrsChallenge',
    // the row of names and levels; in it the game's box round a sideways strip, with its two arrows and the strip itself
    passRows: 'QuestsChallengesComponentStyle-containerTiers',
    scrollBox: 'ScrollBarStyle-scrollBarWrapper',
    scrollArrows: 'ScrollBarStyle-arrowsWrapper',
    scrollStrip: 'ScrollBarStyle-itemsWrapper',
    // the Elite pass's title: only that pass has it
    passEliteTitle: 'QuestsChallengesComponentStyle-eventTier',
    // one level's column; the last level is not among them, it has a block of its own on the right (the Elite pass's has no name, so it
    // is found by the layer in it)
    passLevel: 'ChallengeTierComponentStyle-blockTier',
    passLastLevel: 'QuestsChallengesComponentStyle-maxTierBlock',
    passEliteLastLayer: 'QuestsChallengesComponentStyle-blockGradientEvent',
    // the player's level, his stars (two texts: "465" and "/ 500") and the bar that says how much of the level he has
    passLevelNumber: 'ChallengeBarInfoComponentStyle-commonBlockTier',
    passStars: 'ChallengeBarInfoComponentStyle-parametersStars',
    passBar: 'ChallengeProgressBarComponentStyle-progressBar',

    // ---- the Missions screen ----
    // the box under its tabs (the Battle pass is drawn in it too)
    missionsContent: 'QuestsComponentStyle-content',
    // the missions as cards, a strip that scrolls sideways, and as rows, a list that scrolls down (a name with no group)
    missionCards: 'MainQuestComponentStyle-scrollContainer',
    missionRows: '-mainQuestBlock',
    // a sideways strip of big cards: the first page, the contracts, and the battle modes page. On the first page only it is right in the
    // screen's own box (a name with no group, on many screens)
    bigCards: 'ScrollingCardsComponentStyle-scrollCardPick',
    screenBox: '-container',

    // ---- the settings screen ----
    settingsWindow: 'SettingsComponentStyle-containerBlock',
    settingsContent: 'SettingsComponentStyle-blockContentOptions',
    settingsActiveTab: 'SettingsMenuComponentStyle-activeItemOptions',
    settingsScrollMenu: 'SettingsComponentStyle-scrollingMenu',
    settingsOptions: 'SettingsComponentStyle-settingsBlockOptions',
    settingsHeadline: 'SettingsComponentStyle-textHeadlineOptions',
    settingsForm: 'GameSettingsStyle-containerFormOptions',
    settingsBorderLine: 'SettingsComponentStyle-borderLineOption',
    settingsBlock: 'SettingsComponentStyle-commonBlock',
    settingsCheckRow: 'CheckBoxComponentStyle-oneSetting',
    checkbox: 'CheckBoxStyle-checkbox',
    settingsButtons: 'SettingsButtonsComponentStyle-containerGroupButton',

    // ---- the loading screens ----
    appLoader: 'ApplicationLoaderComponentStyle-container',
    // the content of "Press any button to start", inside the frame the login and sign-up screens use too: only the start screen has it
    startScreen: 'StartScreenComponentStyle-mainContainer',
} as const;

// ".name": an element with exactly this class.
export const dot = (name: string): string => `.${name}`;

// [class*="name"]: an element with a class holding this text (the game's class names can gain a part).
export const having = (name: string): string => `[class*="${name}"]`;
