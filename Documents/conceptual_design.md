# Conceptual Data Model (Phase 1)
## Entities & Attributes
###  User（創作者）

    User_ID [PK, Auto, UUID] : システムが一意に識別する創作者ID

    Display_Name [Required, String] : 画面上に表示する作者名（例: 星香、末摘花）

    Role [Required, Enum] : 権限区分 { Admin, Creator, Viewer }

### Character（魔法使い・登場人物）

    Character_ID [PK, Auto, UUID] : 一意の識別子

    Author_ID [FK -> User.User_ID, Required] : オーナーシップ管理（作成者本人のみ編集・削除可能）

    Full_Name [Required, String] : 原語フルネーム・A-Zソート用（例: "Harry James Potter"）

    First_Name [Optional, String] : 原語名・インデックス用（例: "Harry"）

    Last_Name [Optional, String] : 原語姓・インデックス用（例: "Potter"）

    Display_Name [Required, String] : 画面表示名（未入力時は First_Name と Last_Name から自動導出）

    House_of_Origin [Optional, String] : 所属家系・血統のルーツ（姓と異なる場合や名家設定の自由記述枠）

    Alias [Optional, String] : 愛称、別名、日本語表記揺れ（全文検索用インデックス）

    Year_of_Enrolment [Required, Integer] : 入学年度（西暦・秋）。学年計算の絶対基準

    Date_of_Birth [Optional, Date] : 生年月日（YYYY-MM-DD）

    Pedigree [Required, Enum] : 血統区分 { Pure-blood, Half-blood, Muggle-born, Squib, Muggle, Unknown }

    House [Optional, Enum] : 所属寮 { Gryffindor, Slytherin, Ravenclaw, Hufflepuff, None }

    Gender [Optional, String] : 性別

    Wand_ID [FK -> Wand.Wand_ID, Optional] : 所持する杖への参照

    Fav_Sub [Optional, String] : 得意科目

    Worst_Sub [Optional, String] : 苦手科目

    Notes [Optional, Text] : 設定詳細・フレーバーテキスト

### Wand（杖）

    Wand_ID [PK, Auto, UUID] : 一意の識別子

    Wood [Required, String] : 木材（例: 柊、トネリコ）

    Core [Required, String] : 芯（例: 不死鳥の尾羽根）

    Length [Optional, Decimal] : 長さ（インチ/cm数値）

    Flexibility [Optional, String] : 柔軟性（例: 「しなやか」「適度な弾力」）

    Description [Optional, String] : 由来や特記事項

## Business Rules & Integrity Constraints
### 英国学年度自動算出ルール
    Date_of_Birth が入力された場合、9月1日を基準日として Year_of_Enrolment を自動算出する。  
    9月1日以前生まれ：$\text{誕生年} + 11$  
    9月2日以降生まれ：$\text{誕生年} + 12$  
    Date_of_Birth が未入力の場合は、手動で入力された Year_of_Enrolment を正として扱う。  
### 血統による属性制約（ドメイン整合性）
    Pedigree が Muggle または Squib の場合：House は強制的に None（所属なし）とする。  
    Wand_ID は NULL（杖を持たない）とする。  
    オーナーシップ制御編集・削除操作は、セッションの User_ID と当該レコードの Author_ID が一致する場合、または Role == Admin の場合のみ許可する。  