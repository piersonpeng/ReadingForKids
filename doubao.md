# Seed-Audio-1.5 提示词指南

> 全部文档的索引见 [llms.txt](https://ark.volcengine.com/llms.txt)；在任一文档页面地址后追加 `.md` 可获取该页的 Markdown 版本。

本文介绍 Seed-Audio-1.5 音频生成与音频分轨提示词的编写方法。
- 生成音频时，可直接描述想要的声音，也可写成声音脚本，安排声音的先后、互动与变化；有明确时间要求时，再加入时间轴。
- 拆分音频时，需要写清希望输出的音轨数量、每条音轨保留的声音，以及不同目标之间的边界。

**使用 Skill 快速上手**

<!--
Doubao Seed Audio 1.5 提供两个独立 Skill，可按需安装：

| Skill | 功能 | 适用任务 |
| --- | --- | --- |
| `seed-audio-1-5-pe` | 根据提示词规范优化提示词，不调用 API。适用于不会写声音提示词、已有台词但缺少表演说明或结构混乱的场景：您只需提供原始文字，Skill 会在保留台词与明确要求的前提下，补充可执行的表演、音乐、环境声、音效和时间组织描述。 | 文生音频、多模态参考生音频、音频分轨 |
| `seed-audio-1-5-api` | 调用方舟音频生成 API，单次调用执行一类任务 | 文生音频、多模态参考生音频、音频分轨、视频翻配 |

**提示词优化 Skill**

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-pe \
     --yes
   ```

2. 安装完成后，在 AI Agent 对话框中输入：

   ```text
   /seed-audio-1-5-pe + 待优化的提示词
   ```

**API 调用 Skill**

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-api \
     --yes
   ```

2. 安装完成后，在 AI Agent 对话框中输入：

   ```text
   /seed-audio-1-5-api + 你的音频生成任务
   ```
-->

| Skill | 功能 | 适用任务 |
| --- | --- | --- |
| `seed-audio-1-5-pe` | 根据提示词规范优化提示词，不调用 API。适用于不会写声音提示词、已有台词但缺少表演说明或结构混乱的场景：您只需提供原始文字，Skill 会在保留台词与明确要求的前提下，补充可执行的表演、音乐、环境声、音效和时间组织描述。 | 文生音频、多模态参考生音频、音频分轨 |

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-pe \
     --yes
   ```

2. 在 Agent 对话框中输入以下内容，开始调试提示词。

   ```text
   请使用 seed-audio-1-5-pe Skill 优化以下提示词，只优化文字，不生成音频：
   <你的提示词内容>
   ```

<span id="audio-generation"></span>
## 音频生成场景

<span id="granularity"></span>
### 三种描写粒度

不同的描写粒度对应不同的控制精细度，可根据场景选择：

| **描述粒度分类** | **复杂程度** | **什么时候使用** | **适合场景** |
| --- | --- | --- | --- |
| 1. **简单描述** | 低 | 需求简单，只描述"想要什么声音、有什么特点" | 短配音、简单背景音 / 环境音 |
| 2. **声音脚本** | 中 - 高 | 控制"声音如何发展、谁先谁后、怎样互动" | 独白、有声书、讲师授课等 |
| 3. **时间轴声音脚本** | 中 | 各种声音具体在什么时间出现、持续或重叠 | 精细化调整生成效果 |

<span id="granularity-simple"></span>
#### 简单描述

- **公式参考**：`声音主体` ＋ `听感特征` ＋ `必要限制`
- **说明**：声音主体可以是人声、环境声、音效等。

**文生音频（T2A）示例**：

| **类型** | **输入 prompt** | **生成效果** |
| --- | --- | --- |
| 单人短配音 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/01-t2a-single-teacher-out.wav" title="01-t2a-single-teacher-out.wav" controls></audio> |\
|  | 只需要人声，无背景音。男老师清晰自然地讲课，语速适中，说话流畅，严格按照如下内容播讲："世界。" |  | \
|  | ``` |  |
| 单人配音 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/02-t2a-single-mindful-en-out.wav" title="02-t2a-single-mindful-en-out.wav" controls></audio> |\
|  | 【录音约束】 只出这一个人的干声：近距离人声，不要配乐、音效、环境声、房间混响、第二个说话人，也不要在开头或结尾留空白。句与句之间只有自然换气，不要留长停顿。 |  | \
|  | 青年女性，声音年轻柔和，气声偏多，语速平缓，用平静自然的语气连续说完："I've told you before, this is not how we handle things around here. Let me finish what I have to say, and then you can decide for yourself. There is really no need to rush any of this." |  | \
|  | ``` |  |
| 旁白：温暖讲述 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/03-t2a-narration-warm-out.wav" title="03-t2a-narration-warm-out.wav" controls></audio> |\
|  | 旁白，音色是成熟女性，声线温暖柔和，吐字清晰，语速舒缓，像在近处轻声讲述一段回忆，讲述道："小时候，夏天很长。长到一个午后，就装得下所有的心事。"人声清晰，混响很少，无背景音乐。 |  | \
|  | ``` |  |

<!--
| 混合声音：咖啡馆氛围 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/06-t2a-ambience-cafe-out.wav" title="06-t2a-ambience-cafe-out.wav" controls></audio> |\
|  | 温暖的小型咖啡馆内，轻柔的爵士钢琴作为低音量背景音乐，伴随远处模糊的交谈声、偶尔的瓷杯轻碰声和咖啡机蒸汽声。近场拾音。声音自然、有远近层次，没有清晰可辨的对话，整体轻松舒适。 |  | \
|  | ``` |  |
-->

<!--
| 单个音效：金属撞击 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/04-t2a-sfx-metal-hit-out.wav" title="04-t2a-sfx-metal-hit-out.wav" controls></audio> |\
|  | 一根厚重的金属管掉落在棚面上，发出低沉坚硬的撞击声，带短暂的金属震颤和自然余响。声音近而清晰，背景安静，无人声、无音乐。 |  | \
|  | ``` |  |
| 设计音效：魔法能量 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/05-t2a-sfx-magic-energy-out.wav" title="05-t2a-sfx-magic-energy-out.wav" controls></audio> |\
|  | 一团悬浮的魔法能量发出持续的低频嗡鸣，夹杂细密、明亮的晶体颤音。声音具有轻微脉动感，神秘而柔和，带宽阔的空间混响。无人声、无音乐。 |  | \
|  | ``` |  |
-->

**文 + 参考音频 → 音频（TA2A）示例**：

| **类型** | **输入（参考音频 + prompt）** | **生成效果** |
| --- | --- | --- |
| 节目主持配音 | **参考音频** | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/08-ta2a-radio-host-out.wav" title="08-ta2a-radio-host-out.wav" controls></audio> |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/07-ta2a-radio-host-ref.wav" title="07-ta2a-radio-host-ref.wav" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 男子（中青年男性，播音腔，声音低沉，浑厚，有磁性，沉稳，电台播音风格，@音频1）咬字有力，语调平稳，正式地宣布："最佳流行音乐演唱专辑奖入围的有：某歌手的某专辑、另一位歌手的某专辑、第三位歌手的某专辑。" |  | \
|  | ``` |  |
| 短视频口播 | **参考音频** | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/10-ta2a-spanish-news-out.wav" title="10-ta2a-spanish-news-out.wav" controls></audio> |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/1-simple-description/09-ta2a-spanish-news-ref.wav" title="09-ta2a-spanish-news-ref.wav" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 室内办公环境，人声距离近，无明显混响。讲述者（青年男性，嗓音低沉，声音沉稳，卡斯蒂利亚口音西班牙语，内容创作者或播报员，@音频1）面对镜头，语速稳定适中、语气平稳地介绍道："Las leyes contra la sodomía o leyes 'buggery' son de hace quinientos años, pero hoy protagonizan una polémica judicial en Londres." |  | \
|  | ``` |  |

<span id="granularity-script"></span>
#### 声音脚本

- **公式参考**：`开场声音与环境` ＋ `按顺序发生的人声 / 音效 / 音乐` ＋ `声音之间的衔接变化` ＋ `结尾的收束方式`
- **重点**：把声音之间的时序关系和配合写清楚，音乐音效明确是持续的还是短时的。
- **可套用的 prompt 模板参考**：

  > 音频使用场景 / 风格。在〈空间场景〉中，先听见〈开场声音〉，随后〈新的声音或人物台词〉；在〈某句话、动作或声音〉出现时，〈另一种声音〉同时进入，并〈增强、减弱、靠近或远离〉；最后〈人声、音乐和环境声如何结束〉。

**文生音频（T2A）示例**：

| **类型** | **输入 prompt** | **生成效果** |
| --- | --- | --- |
| 双人对话，音乐在关键台词后进入 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/11-t2a-scene-rainy-return-out.wav" title="11-t2a-scene-rainy-return-out.wav" controls></audio> | \
|  | 影视对话场景。安静的室内，窗外持续传来轻微雨声。先响起几下轻轻的敲门声，随后门被缓缓推开。一位年轻女性略带迟疑地问："你怎么来了？"一位声音低沉、略带沙哑的男性停顿片刻，轻声回答："我怕你还在等。"话音落下后，柔和的钢琴音乐慢慢进入。女性轻轻吸了一口气，声音有些发颤："进来吧。"随后响起关门声。对话期间，音乐和雨声始终保持轻微。 |  | \
|  | ``` |  |
| 动作场景，人声、音效和音乐交错 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/14-t2a-scene-action-collapse-out.wav" title="14-t2a-scene-action-collapse-out.wav" controls></audio> | \
|  | 影视剧风格。空旷的石厅里，先响起缓慢的脚步声，伴随轻微的盔甲碰撞和远处的滴水声。脚步突然停下，一位年轻女性压低声音说道："等等，有东西过来了。"话音刚落，远处传来低沉的咆哮，沉重的撞击声紧接着响起，越来越近。低音弦乐此时缓缓进入，逐渐增强。随后响起拔剑的金属摩擦声，一位中年男性急促地喊："退后！"喊声结束的瞬间，一声猛烈撞击爆发，音乐同时转为强烈的管弦乐。撞击的余响中夹杂碎石落地声，随后音乐迅速减弱，只留下人物急促的呼吸和石厅里的回声，最后自然消散。 |  | \
|  | ``` |  |
| 环境音效，声音由远及近 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/12-t2a-sfx-rain-entry-out.wav" title="12-t2a-sfx-rain-entry-out.wav" controls></audio> | \
|  | 纯环境音和音效。夜晚的小巷里，持续下着细密的雨。先听见远处有人踩过积水的脚步声，脚步逐渐靠近，每一步都带起轻微水花。随后，一串钥匙在近处轻轻碰撞，接着响起钥匙插入锁孔和转动门锁的声音。木门吱呀打开，脚步声进入屋内。门关闭后，室外雨声变得低闷，只剩近处衣物滴水的声音，最后逐渐归于安静。全程无人声、无音乐。 |  | \
|  | ``` |  |
| 背景音乐，逐步增加层次 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/13-t2a-bgm-piano-strings-out.wav" title="13-t2a-bgm-piano-strings-out.wav" controls></audio> | \
|  | 纯音乐。一段温暖、舒缓的纯音乐，开头由钢琴独奏，用稀疏、轻柔的音符引出旋律。随后，柔和的弦乐长音缓缓进入，铺在钢琴下方。音乐发展到中段时，加入轻量打击乐，节奏逐渐清晰，旋律也变得更加舒展明亮。临近结尾，打击乐先退出，弦乐逐渐减弱，最后由钢琴落在一个稳定的和弦上，让余音自然消散。全程无人声。时长 15 秒。 |  | \
|  | ``` |  |

**文 + 参考音色生音频（TA2A）示例**：

| **类型** | **输入（参考音频 + prompt）** | **生成效果** |
| --- | --- | --- |
| 单人广告配音（指定参考音色） | **参考音频** | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/16-ta2a-ad-lunch-promo-out.wav" title="16-ta2a-ad-lunch-promo-out.wav" controls></audio> |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/15-ta2a-ad-lunch-promo-ref.wav" title="15-ta2a-ad-lunch-promo-ref.wav" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 电视广告场景。音乐开头电吉他融合电贝斯先进入随后加入架子鼓，在架子鼓一串鼓花后结束，节奏紧凑鼓点有颗粒感，风格摇滚，营造出充满活力的氛围。电吉他进入的同时，男子（青年男性，音调偏高，轻微鼻音，热情，有活力，广告宣传风格，@音频1）用充满力量的语调，以典型的促销广告风格大声说道："超值硬核午餐，19 元起！最后一波，即将售罄！"充满紧迫感和说服力。随着话音落下，音乐也以最后的一声架子鼓鼓声收尾。 |  | \
|  | ``` |  |
| 双人对话（指定参考音色） | **参考音频 1** | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/19-ta2a-audiobook-family-out.wav" title="19-ta2a-audiobook-family-out.wav" controls></audio> |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/17-ta2a-audiobook-family-ref-male.wav" title="17-ta2a-audiobook-family-ref-male.wav" controls></audio> |  | \
|  | **参考音频 2** |  | \
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/2-sound-script/18-ta2a-audiobook-family-ref-female.wav" title="18-ta2a-audiobook-family-ref-female.wav" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 有声书。旁白（中年男性，嗓音低沉，沙哑，有鼻音，气质沉稳，有声书风格，@音频1）语调平稳地讲述道："顾陌直接抢了顾母要投江的台词。"女子（青年女性，音调稍低，轻微沙哑，有鼻音，柔和，@音频2）表面上满不在乎的语气，实则带着威胁和压迫："没关系啊，咱们一家有福同享，有难同当，大不了一起饿死就是了。" |  | \
|  | ``` |  |

**文 + 参考音频 + 制作视频 → 音视频直出（TAV2A）示例**：

| **类型** | **输入（参考音频 + prompt）** | **生成效果** |
| --- | --- | --- |
| 故事旁白 + 背景音乐与音效 | **参考音频** | [视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-tav2a-output-video.mp4) |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-tav2a-reference-audio.wav" title="参考旁白音频" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 旁白必须绑定 @音频1，所有旁白台词均使用该参考人物音色。旁白使用 @音频1 的音色，按下文指定的年龄感、语气和节奏演绎。 |  | \
|  |  |  | \
|  | [0.000s:7.000s]极轻、温暖、克制的钢琴，弦乐与木管纯器乐配乐从开场响起，柔和中低音弦乐持续铺底，单簧管奏出稀疏、带呼吸感的短旋律，音乐微弱可闻。背景是安静柔软的室内底声，指腹擦过旧金属表壳，垂下的表链随手势产生极轻、零散的金属细响。<end_of_timestamp>旁白（@音频1，约40岁的女性，温润自然的女中音，带细微沙哑和松软的气声，咬字清楚，句尾轻轻落下，语气亲近朴实，像在灯下向家人讲旧事）说道：“出发那天，我只带走了一只箱子，和这块表。”双手把怀表轻放在铺着老照片的桌面，发出被纸张缓冲的细小接触声，照片轻擦，表链落下后零星轻响并自然消退。音乐持续铺底，单簧管旋律继续延伸，弦乐和声轻轻收紧。环境自然衔接门外细雨与檐下滴水，年轻男子低头合上怀表，发出清脆的金属碰撞声，将表收进胸前衣襟，传来柔软衣料摩擦和表链滑入衣内的细响，伴随极为轻微的呼吸与衣料声。男子转身走向门外，脚步从室内地面移向门槛，逐渐远去。[7.000s:23.000s]弦乐和声保持轻轻收紧，木管旋律暂时稀疏，音乐连续延伸不中断。脚步与雨声逐渐退到远景，木质店堂的安静底声进入，门外仅有低低的街巷活动声，没有可辨识的交谈。<end_of_timestamp>旁白（低声回望，带一点漂泊后的平静）说道：“过了海，我在陌生的街巷里，带着它过了很多年。”男子把怀表挂到柜台旁的木柱上，表链绷紧，金属挂环与支点轻轻接触，摆动渐止后归于安静。随后手掌移向账本，纸页擦动，拨动算盘，木珠短促、干燥、轻重自然的拨珠声随手指动作清晰出现，背景人物走动与整理物件的声音轻而远。弦乐持续铺底，单簧管短旋律缓缓回归。旁白（温厚，平实中带眷恋）说道：“后来，它陪我开店、成家，也陪我慢慢老去。”年老的男子继续拨动算盘，门外自行车经过时仅有一阵轻微滚轮声掠过并远去。男子停下手、抬头，再伸手取下挂着的怀表；算盘声随动作停止，表链与挂点轻碰，衣袖擦过柜台边缘。取表时周围声音轻轻退后，突出这一下细小接触。镜头移向家人围坐的饭桌，店堂背景自然过渡为温暖的用餐声：筷子轻碰瓷碗、碗底轻触桌面、衣袖移动，以及极轻、无可辨词句的含笑气息。男子拿起怀表，伸手递向孩子，衣料轻擦，表链随动作轻轻滑动。弦乐和木管增加一点暖意，保持小编制和低音量。旁白（温润微哑，声音更轻，在最后半句前自然停顿）说道：“等它落进孩子手里，我才明白——带走的不是时间，是家。”怀表轻放进孩子张开的掌心，接触柔软、细微，没有坚硬撞击；表链滑落，在表壳边缘留下极轻的一两下金属碰触。成年人的手轻覆孩子掌心后移开，保留皮肤与袖口的细微摩擦。最后配乐以轻柔、安定、略带眷恋的和声持续，尾音自然延展、缓慢衰减。 |  | \
|  | ``` |  |
| 多人剧情配音 + 背景音乐与音效 | **参考音频 1：文珊** | [视频](https://arkdocs.tos-cn-beijing.volces.com/videos/seed-audio-prompt-guide/2-sound-script/24-tva2a-space-station-out.mp4) |\
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-space-station-reference-audio-wenshan.wav" title="文珊参考音频" controls></audio> |  | \
|  | **参考音频 2：高谦** |  | \
|  | <audio src="https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-space-station-reference-audio-gaoqian.wav" title="高谦参考音频" controls></audio> |  | \
|  | **prompt** |  | \
|  | ```text |  | \
|  | 文珊使用 @音频1 的音色，高谦使用 @音频2 的音色。各自按下文的语气和发力方式演绎。指挥人员使用独立女声，经对讲机传出。 |  | \
|  |  |  | \
|  | 整体音质动态范围大，部分高强度撞击声伴有轻微过载失真，整体清晰度尚可。 |  | \
|  | 全程持续覆盖工业密闭空间的环境底噪，以机械运转的低频嗡鸣为基底，夹杂设备受压产生的细微金属震颤声，声场紧凑厚重，全程作为底层背景声持续存在。 |  | \
|  | 背景配乐从小调自由节拍的缓慢纯音乐悄然淡入，以弦乐和电子合成器的长音持续铺底，无明显主旋律，低频声响烘托紧张压抑的灾难紧迫感，音量随剧情推进逐步抬升。 |  | \
|  | 开篇先是一声重型金属结构猛烈冲撞的沉重巨大轰鸣，空间感极强，紧接着传出两声近处金属构件碰撞摩擦的短促哐当声。 |  | \
|  | 文珊（@音频1）台词前伴随一声急促的喘息，语速偏快，语气急切焦灼地报告：“裂口还在扩。” |  | \
|  | 近距手持对讲机传出轻微的电流滋滋杂音。 |  | \
|  | 指挥人员语速平稳规整，语气极度冷静克制，不带多余情绪，通过通讯设备通报：“三区施压，二十六秒到临界。” |  | \
|  | 高谦（@音频2）咬字短促有力，语气果断硬核，充满不容置疑的命令感，下达指令：“放弃旁路，先封主裂口。” |  | \
|  | 此前的紧张配乐在指挥人员说完台词后短暂隐入音效。 |  | \
|  | 背景中先传来一阵持续较短的机械部件运转细碎摩擦声，随后接连响起两声近处声场饱满、冲击力强的沉重金属撞击闷响。 |  | \
|  | 高谦高声呼喊，语气急切有力，重音落在“给我”二字上索要工具：“封度板，给我！” |  | \
|  | 多件重型金属物件接连碰撞、摩擦与撬动，发出一连串对应操作重型金属封板锁扣动作的密集哐当、嘎吱声。 |  | \
|  | 文珊台词前伴随一声发力后的闷哼，语气慌张急促，音量偏高，带着突发故障的慌乱感紧急通报：“左锁扣卡住了！” |  | \
|  | 高谦全程高声命令，语气层层递进愈发激昂，连续下达指令：“手动复位！外环阀已关，给你们五秒”，风明显降低一个层级，通过短暂自然衰减完成，仍保留板缝漏气。五秒抢修窗口内，呼吸声、机械复位声、液压加压声和齿轮咬合声更加清晰。BGM同步收紧，只留下微弱但持续可闻的低频与悬而未决的和声，保持屏住呼吸的张力，全程不静音。高谦粗哑地短吸一口气，集中发力、声嘶力竭地说道：“一起...！推！！！”最后“一起”和“推”几个字嘶哑的嘶吼着全力爆发，重音依次落在“一起”“推”俩处，“推”字发音拖长。 |  | \
|  | 先是近处金属锁扣部件快速复位的利落咔哒咬合声，随后传来一段金属外环阀转动闭合的沉稳机械摩擦声，最后响起一声近处力道十足、对应锁扣彻底锁死动作的金属撞击声。 |  | \
|  | 文珊语气带着脱险后的释然与激动，音量偏高，声线微微颤抖，高声宣告：“锁上了！”，尾音后释放出一声紧绷后的长闷哼。 |  | \
|  | 新的背景配乐以缓慢小调自由节拍的弦乐长音铺展，音区偏高音量克制，紧绷感逐步消解，转向带疲惫感的舒缓氛围，在文珊喊出“锁上了”后缓缓淡入，一直延续到音频片尾。 |  | \
|  | 指挥人员语气恢复平稳冷静，语速适中，正式通报：“气密回升。” |  | \
|  | 文珊连续发出数声悠长沉重的事后喘息声，气息从急促逐渐放缓，呼吸声细节清晰。 |  | \
|  | 全程伴随的舒缓配乐延续到音频片尾自然结束。 |  | \
|  | ``` |  |

<span id="granularity-timeline"></span>
#### 时间轴声音脚本

- 复杂时间线控制（音效与 BGM 出现时机、持续时长、与台词衔接的整条时间线编排）为本版本增强能力。

**参考形式**：

- **形式 1**：在 prompt 中用 `[起始秒:结束秒]` 标注整段时长、台词位置、音效与配乐转场时机。

  ```Plain Text
  [0.0s:49.5s] 整段伴随着动感且富有节奏感的电子配乐。[0.0s:1.2s] 开头有一声清脆的水花溅起声。小男孩（声线稚嫩、干净，气质纯真）语速平稳舒缓，语气轻快、天真烂漫地描述道：[1.9s:4.9s] "BYD is the big ship that I saw at the pier." …… [13.4s:15.4s] 此时音乐转为更为激昂、充满科技感的快节奏旋律，穿插着相机快门的模拟音效。
  ```

- **形式 2**：整段设定时间轴控制。

  ```Plain Text
  [整体要求]
  〈用途、整体风格、目标时长〉。只朗读台词，不朗读角色名、时间码和说明文字。
  [Speakers]
  角色A：〈年龄感、声音性别、音色、基本说话特点〉。
  角色B：〈年龄感、声音性别、音色、基本说话特点〉。
  [Timeline]
  00:00-〈结束时间〉 [Background] 〈场景、持续环境声、空间感、远近与音量〉。
  00:00-〈时间点〉 [Music] 〈音乐风格、情绪、乐器、节奏，以及进入或退出方式〉。
  〈起止时间〉 [Sound Effect] 〈声音由什么产生、听起来怎样、远近与变化〉。
  〈起止时间〉 角色A（〈本句情绪、语速、停顿或重音〉）："〈台词〉"
  〈起止时间〉 [Pause] 〈谁停止发声，哪些背景声音继续保留〉。
  〈起止时间〉 角色B（〈本句情绪与表演方式〉）："〈台词〉"
  〈起止时间〉 [Sound Effect] 〈与台词同时发生或衔接发生的音效〉。
  〈起止时间〉 [Music] 〈音乐在此处进入、增强、转变、减弱或停止〉。
  〈起止时间〉 [Ending] 〈最后保留什么声音，各层声音如何收尾〉。
  根据内容继续添加时间段。不涉及的角色或声音类型可以直接删除。
  ```

**文生音频（T2A）示例**：

| **类型** | **输入 prompt** | **生成效果** |
| --- | --- | --- |
| 含背景配乐的三人对话时间轴 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/3-timeline-script/25-t2a-timeline-multi-role-out.wav" title="25-t2a-timeline-multi-role-out.wav" controls></audio> | \
|  | Audio Book/Audio Drama |  | \
|  | [Speakers] |  | \
|  | - Mommy Aden: 30s female, warm, patient, soothing storyteller voice |  | \
|  | - Lily: 8 female, curious, sweet, reading carefully |  | \
|  | - Leo: 14 male, thoughtful, steady, slightly deeper voice |  | \
|  | [Timeline] |  | \
|  | 00:00-01:17 [Background] Cozy living room, warm acoustics, extremely quiet noise floor, close-miked. |  | \
|  | 00:00-01:17 [Music] Soft, slow-tempo piano with gentle ambient strings, calm and reflective. |  | \
|  | 00:00-00:03 Mommy Aden (gentle, settling in): <soft throat clearing> Right, so... |  | \
|  | 00:03-00:33 Mommy Aden (calm, storytelling rhythm): We've kind of talked about this already. Satan, who was Lucifer in heaven, was one of the angels. And he used to sing very, very beautifully. But he wanted people to worship him. He got so proud, and because of that pride, he wanted to be like God. He even tried to take over. And what happened? God said, "Get out of here," and cast him out of heaven. |  | \
|  | 00:34-00:35 Lily (quietly absorbing): Okay. |  | \
|  | 00:36-00:44 Leo (thoughtful, steady): And you know what, Mom? The Bible actually says that pride comes before a fall. That's exactly what happened to him. |  | \
|  | 00:44-00:46 <soft paper rustling> |  | \
|  | 00:46-00:51 Lily (reading, slightly hesitant): So, this next question is for you, Mommy Aden. |  | \
|  | 00:52-00:53 Mommy Aden (warm, encouraging): Okay. |  | \
|  | 00:54-00:56 Lily (careful pronunciation): It's from... Tefi? |  | \
|  | 00:57-01:03 Lily (curious, finding her rhythm): Did God create demons? If so, why? |  | \
|  | 01:04-01:13 Mommy Aden (deliberate, tender): Hmm. God did not create demons, sweetie. <soft breath> God created angels. |  | \
|  | ``` |  |
| 单人配音：控制停顿与情绪变化 | ```text | <audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/seed-audio-prompt-guide/3-timeline-script/26-t2a-timeline-monologue-out.wav" title="26-t2a-timeline-monologue-out.wav" controls></audio> | \
|  | 影视剧单人独白。 |  | \
|  | [Speakers] |  | \
|  | 女声：青年女性，音色偏低，略带沙哑，情绪克制。 |  | \
|  | [Timeline] |  | \
|  | 00:00-00:08 [环境音/混音要求] 只有近距离人声，带轻微空旷混响，无环境噪声、无音乐。 |  | \
|  | 00:00-00:01 女声（压抑情绪）：〈轻轻吸气〉 |  | \
|  | 00:01-00:03 女声（低声，略带哽咽）："梦还没碎……" |  | \
|  | 00:03-00:04 [暂停] 人物停顿，前一句的混响自然衰减。 |  | \
|  | 00:04-00:07 女声（逐渐坚定，最后两字清楚有力）："人，就不能认输。" |  | \
|  | 00:07-00:08 [结尾] 人声停止，混响自然消散。 |  | \
|  | ``` |  |

<span id="elements"></span>
### Prompt 要素描写技巧

<span id="elements-role"></span>
#### 角色声音设定

- **描写要点**：要表达清楚"谁在说话，这个声音本身有什么特点"、以及"台词以什么样的情绪和节奏表达"。
- **推荐写法**：`年龄感与声音性别` ＋ `音域高低` ＋ `声音质感` ＋ `辨识特点` ＋ `情绪状态` ＋ `语速`
- **可套用的 prompt 模板参考**：

  > - 中文：〈年龄感与声音性别〉，〈音域〉，音色〈声音质感〉，带有〈辨识特点〉。情绪〈状态或变化〉，以〈语速与停顿方式〉说话。台词："〈内容〉"
  > - English: A 〈perceived age and voice gender〉 voice in a 〈vocal register〉, with a 〈vocal texture〉 tone and 〈distinctive vocal traits〉. Convey 〈emotional state or progression〉, speaking at 〈pace and pause pattern〉. Dialogue: "〈content〉"

- **常用表达词汇**：

| 描述角度 | 常用中文词汇 | 对应英文 |
| --- | --- | --- |
| 年龄感与声音性别 | 儿童声、青年声、中年声、老年声；男声、女声、中性声音 | child's voice; young adult voice; middle-aged voice; elderly voice; male voice; female voice; androgynous voice |
| 音域高低 | 低沉、偏低、中低、中音、中高、偏高、尖锐 | deep, low-pitched; mid-to-low pitched; mid-range voice; mid-to-high pitched; high pitched, piercing |
| 声音质感 | 浑厚、磁性、饱满、轻盈、质朴、顺滑、轻微沙哑、粗粝、有颗粒感 | deep and full-bodied; resonant; rich; light; smooth; slightly husky; raspy; gritty |
| 辨识特点 | 带气声、略带鼻音、轻微气泡音、细微颤音、咬字清晰、发音松弛 | breathy; slightly nasal; light vocal fry; a subtle vocal tremor; crisp articulation; relaxed articulation |
| 情绪状态 | 平静、温柔、好奇、迟疑、欣喜、悲伤、紧张、愤怒、坚定、克制、漫不经心 | calm; gentle; curious; hesitant; delighted; sad; tense; angry; resolute; restrained; offhand |
| 语速 | 缓慢、舒缓、正常、稍快、急促；自然停顿、逐渐加快、句尾放慢 | slow; unhurried; normal pace; slightly brisk; hurried; natural pauses; gradually speeding up; slowing at sentence endings |
| 节奏与停顿 | 均匀平稳、自然停顿、断断续续、连贯紧凑 | steady and even; natural pauses; halting; fluid and tightly paced |
| 局部速度变化 | 逐渐加快、逐渐放慢、关键句放慢、句尾放慢 | gradually speed up; gradually slow down; slow down for key lines; slow down at sentence endings |

- **典型角色 & 音色描述参考**：

  - **沉稳叙事男声（有声书）**：30s-40s，grounded baritone，warm textured，calm and immersive，slow measured pace
  - **反派 / 魔修**：low hoarse，slightly gritty，cold and mocking，restrained hostility
  - **治愈旁白（广告 / 晨间）**：mid-20s，fresh clean warm tone，reassuring，moderate steady pace
  - **清冷女主**：cold crisp tone，low breathy，restrained emotion
  - **温柔导师 / 冥想引导**：slow grounded pace，soft warm，sincere and peaceful

- **避坑规则**：

  - 不要写抽象词：「好听」「高级」（对模型无效）
  - 必须写：年龄段 + 声线厚度 + 情绪 + 语速
  - 剧情对话一定要加情绪标签：tense / weary / mocking / breathless / steady

<span id="elements-dialogue"></span>
#### 台词与非语言人声

- **描写要点**：写明需要说出的内容，以及叹气、轻笑、呼吸等人声动作；同时区分台词和表演说明。
- **推荐写法**：`具体台词` ＋ `人声动作与出现时机` ＋ `朗读范围`
- **常用表达词汇**：

| 描述角度 | 常用中文 | 对应英文 |
| --- | --- | --- |
| 台词内容 | 说道："……"；问道："……"；旁白："……" | says, "…"; asks, "…"; narration: "…" |
| 呼吸 | 轻轻吸气、缓缓呼气、深呼吸、急促喘息 | a soft inhale; a slow exhale; a deep breath; rapid panting |
| 笑声 | 轻笑、忍不住笑、放声大笑 | a soft chuckle; an involuntary laugh; hearty laughter |
| 悲伤与叹息 | 轻轻叹气、抽泣、压抑的哭声 | a soft sigh; sobbing; muffled crying |
| 其他人声动作 | 轻轻清嗓、惊讶地倒吸气、发力低吼、痛苦闷哼 | soft throat clearing; a gasp of surprise; a grunt of effort; a muffled groan of pain |
| 出现时机 | 开口前、说话间、停顿时、话音落下后 | before speaking; during speech; during a pause; after the line |
| 朗读范围 | 只朗读引号内台词；旁白与台词均需朗读；不朗读角色名和说明文字 | speak only the quoted dialogue; read both narration and dialogue; do not read speaker labels or directions aloud |

> 简单配音可以只写声音特点、说话方式和台词；需要细致表演时，再增加局部重音、情绪转变与人声动作。多人场景中，先分别设定角色声音，再为每句台词补充表演要求。

<span id="elements-ambience"></span>
#### 环境与音效

- **描写要点**：场景描述决定音频「沉浸感」，是 Seed Audio 区别于普通 TTS 的关键。
- **推荐写法**：`场景与空间` ＋ `声源与动作` ＋ `声音质感` ＋ `远近与强弱` ＋ `出现时机与变化`

  > 描述持续背景时，重点写环境和持续状态；描述具体音效时，重点写动作和触发时机。不必每次填满所有要素。

- **常用表达词汇**：

| 描述角度 | 常用中文 | 对应英文 |
| --- | --- | --- |
| 场景与空间 | 狭小室内、开阔户外、空旷大厅、轻微混响、悠长回响 | a small enclosed room; an open outdoor space; a vast hall; subtle reverb; long reverberation |
| 声源与动作 | 持续雨声、远处车流、人群低语、脚步靠近、衣物摩擦、金属碰撞、纸张翻动 | steady rain; distant traffic; crowd murmur; approaching footsteps; clothing rustle; metallic clinks; paper rustling |
| 声音质感 | 清脆、沉闷、尖锐、柔和、厚重、细碎、有颗粒感 | crisp; dull; sharp; soft; heavy and resonant; faint and scattered; gritty |
| 远近与强弱 | 近处清晰、远处模糊、轻微、突出、隔墙低闷、由远及近 | close and clear; distant and indistinct; faint; prominent; muffled through a wall; approaching from a distance |
| 出现时机与变化 | 贯穿全程、偶尔出现、连续两声、说话期间、话音刚落、逐渐增强、缓缓淡出 | throughout the scene; occasional; two consecutive sounds; during speech; immediately after the line; gradually intensifying; slowly fading out |

- **两种典型写法 / 搭配建议**：

| 典型类型 | 描述重点 | 常用中文表达 | 对应英文表达 |
| --- | --- | --- | --- |
| 环境氛围声（Ambience） | 持续或反复存在的背景声音，建立场景、氛围与远近层次。 | 安静的房间底噪；轻柔风声；持续雨声；模糊的人群低语；远处街道车流；稀疏的远处鸟鸣；远处低沉雷声；远处海浪声。 | quiet room tone; soft wind ambience; steady rainfall; indistinct crowd murmur; distant street traffic; sparse bird calls in the distance; distant rumbling thunder; distant ocean waves |
| 动作与事件音效（Action & Event Sound Effects，含 Foley 拟音） | 具体动作或事件产生的声音，交代声音质感、发生时机与变化。 | 踩过积雪的轻微脚步声；细碎的衣物摩擦声；水滴落地声；两声轻微金属碰撞；添入木柴时突然响起的噼啪声；轻轻翻动纸张；门锁转动声。 | soft footsteps crunching through snow; subtle clothing rustle; water droplets hitting the floor; two light metallic clinks; a sudden crackle as a log is added to the fire; gentle paper rustling; the sound of a lock turning |

- 按场景需要选择背景声与事件音效，写清出现时机和音量主次；
- 一段场景只写 3～5 个音效（多了杂乱）；必须包含 1 个环境氛围声 + 2 个动作 / 事件音效；打斗 / 剧情场景加 echo / tense air / spiritual hum 氛围。

<span id="elements-bgm"></span>
#### BGM 背景音乐

背景音乐仅支持纯音乐，不支持人声歌唱。单独生成纯音乐时，可以描述乐器、节奏、氛围和编曲的变化，无需提供台词。为对白配乐时，还可以指定音乐在哪句台词后进入，以及何时降低音量，让对白保持清晰。

- **推荐写法**：`用途与风格` ＋ `情绪氛围` ＋ `乐器与编配` ＋ `速度与节奏` ＋ `进入与发展` ＋ `音量关系与收尾`
- **常用表达词汇**：

| 描述角度 | 常用中文 | 对应英文 |
| --- | --- | --- |
| 用途与风格 | 对话铺底、片头音乐、电影管弦乐、原声民谣、轻爵士、氛围电子 | dialogue underscore; opening theme; cinematic orchestral; acoustic folk; light jazz; ambient electronic |
| 情绪氛围 | 温暖舒缓、轻松明快、忧伤怀旧、神秘不安、恢弘激昂 | warm and soothing; light and upbeat; melancholic and nostalgic; mysterious and unsettling; grand and triumphant |
| 乐器与编配 | 钢琴主奏、弦乐铺底、铜管重音、轻量打击乐、合成器长音、纯器乐 | piano lead; a string bed; brass accents; light percussion; sustained synth pads; instrumental only |
| 速度与节奏 | 慢速、适中、快速、稳定脉冲、自由节奏、约72 BPM、四四拍 | slow; moderate; fast; a steady pulse; free rhythm; around 72 BPM; 4/4 time |
| 进入与发展 | 开场进入、台词后进入、逐层加入、逐渐增强、推向高潮 | enter at the opening; enter after the dialogue; build in layers; gradually swell; rise to a climax |
| 音量关系与收尾 | 低于人声、轻柔铺底、对白时减弱、突然停止、自然收束、缓缓淡出 | below the voice; a soft underscore; soften during dialogue; stop abruptly; resolve naturally; slowly fade out |

- **各赛道参考**：

  - 有声书悬疑：low strings + faint wooden flute, slow and suspenseful
  - 晨间广告 / 治愈：warm acoustic guitar, bright clean and relaxing, soft lo-fi tone
  - 修仙 / 打斗：deep cinematic strings + sparse drum hits, rising tension, dramatic
  - 游戏酒馆 / 轻松：lively fiddle and light percussion, warm casual tavern vibe
  - 冥想 / 教育：minimal airy pad, slow, calm and spacious, no heavy rhythm

- **强制规范**：所有剧情 / 广告必须写 **low volume under voice / secondary to dialogue**（人声优先、音乐垫底）；纯旁白不用强节奏鼓点；15 秒短广告只写单一乐器，不叠加复杂编曲。

<span id="more-tips"></span>
#### 更多技巧

想要让人声台词的表演更细腻、更自然，除了描述角色的性别、年龄、声线、口音和语气，还可以通过标点符号帮助模型理解台词的停顿和表演细节。

<span id="audio-separation"></span>
## 音频分轨场景

音频分轨任务根据提示词从一段合轨音频中提取目标声音。提示词越明确，越有助于减少声音遗漏、错误归类或不同音轨之间的声音串入。每次任务最多输出 6 条音轨。

<span id="separation-general-rules"></span>
### 通用规则

<span id="separation-long-audio"></span>
#### 将长音频切成短片段

分轨任务支持最长 6 分钟的参考音频。为获得更好的分轨效果，建议将较长音频切成 45～60 秒的片段，逐段处理。

<span id="separation-audible-cues"></span>
#### 使用可听见的特征

模型根据输入音频中的声音判断分轨目标，无法依据衣着、颜色、外貌、画面位置或未发声的角色识别声源。描述人声时，应使用性别、年龄段、音高、音色、口音或说过的台词；描述音效时，应使用材质、动作和声音质感。

**示例对比**：
| **✅推荐** | **❌不推荐** |
| --- | --- |
| 把嗓音低沉的中年男性的语音提取为一条音轨。 | 提取穿蓝色西装的男人的语音。 |

<span id="separation-track-boundaries"></span>
#### 明确音轨数量与边界

按照「一个目标对应一条音轨」的方式，说明需要几条音轨以及每条音轨保留什么。`所有人声`、`所有音效` 等宽泛目标默认会合并为一条音轨；如需分别输出，应逐条编号并明确边界。

**示例对比**：
| **粗分示例** | **细分示例** |
| --- | --- |
| 请导出 3 条音轨：第 1 条为人声独白，第 2 条为背景音乐，第 3 条为所有音效。 | 请把音频分成 6 条音轨：①角色 A 的台词，包含喘息和咳嗽；②角色 B 的台词；③雨声；④刀剑的金属劈砍和撞击声；⑤马叫声和马蹄声；⑥背景音乐。 |

<span id="separation-positive-targets"></span>
#### 正向定义分轨目标

先说明每条音轨需要保留什么，再按需补充排除项。不要只描述需要去掉的声音，否则无法确定剩余声音应如何组合。

**示例对比**：
| **✅推荐** | **❌不推荐** |
| --- | --- |
| 把年轻男性的全部台词提取为一条音轨，不要包含背景音乐和转场音效。 | 给我去掉背景音乐和雨声后的音频。 |

<span id="separation-voice"></span>
### 人声提取

<span id="separation-voice-simple"></span>
#### 简单人声场景

当场景中只有一个说话人，或几个说话人的声学特征明显不同（例如一男一女，或成年男性与幼童）时，简单的性别或年龄段提示词即可稳定生效。

**示例**：
- **男声和女声拆分**："把这段吵架的两个人分开：女生一轨、男生一轨；如果有背景音乐，就再单独给一条音轨，没有就不用。"
- **成人和儿童拆分**："把成年男性的声音导出单独的一轨、孩子的声音导出一轨、背景配乐导出一轨。"
- **合并同性别人声**："把所有的男性人声生成一轨，女性声音生成一轨。"

<span id="separation-voice-complex"></span>
#### 复杂人声场景

当音频中有 3 个及以上说话人、多个声音相近的同性别说话人，或存在动画配音、变声等情况时，不要只依赖年龄段或角色身份区分目标。

同一个说话人在情绪、音量或录音通道变化时，可能被识别为不同说话人；音高或音色相近的不同说话人，也可能被误认为同一个说话人。引用准确的台词有助于定位目标。

应提供目标说话人说过的全部台词，或至少引用 1～2 句有辨识度的原话。如果多人快速交替说话或声音非常相近，可提供目标说话人在片段不同位置说过的 2～3 句台词。

> 从长音频中提取指定说话人时，必须提供目标说话人的全部台词，否则容易混入其他声源。上面的少量台词定位方式不能替代这一要求。

**示例对比**：
| **✅推荐** | **❌不推荐** |
| --- | --- |
| 把说过「Oh, yes. I like that」的角色的全部台词提取为一条人声音轨，另一个角色的台词提取为另一条人声音轨。 | 把年轻男性放在第 1 条音轨，中年男性放在第 2 条音轨。 |

> **多句定位示例**：把说过「你给我闭嘴！」「他根本就不是您孙子！」「亲子鉴定报告我都做了！」的说话人的全部台词提取为一条音轨。

<span id="separation-voice-line-by-line"></span>
#### 逐句指定目标说话人

如果只需要某个说话人的台词，应逐句列出目标原话，并明确只保留列出的台词。「把所有人声和讲话声放在同一条音轨」会合并所有说话人的声音，无法表达提取指定说话人的目标。

**逐句指定示例**：

```text
把说出以下原话的男声提取到一条音轨，只保留列出的台词：
“Al Hafiz”；
“Bye bye”；
“Okay”；
“Salam alaikum”；
“Okay, so we have to put it in the bag, I think”；
“Uh, we'll take out a few and we'll give it away”；
“Okay, look at this bread”；
“Salam alaikum”；
“This is what, naan?”；
“And this one?”；
“What is inside?”；
“Okay, let's take one of these”。
```

<span id="separation-music"></span>
### 音乐提取

描述音乐音轨时，应明确是否保留演唱或其他人声。只写「背景音乐一条音轨」通常表示提取纯器乐背景音乐；如果希望保留歌曲中的演唱，需要显式说明。

- **纯背景音乐**：只把紧张悬疑的背景配乐提取为一条音轨，不要包含人声。
- **音乐包含演唱**：男声口白一条音轨，老年女性人声一条音轨，整段背景音乐一条音轨，其中包含男声演唱部分。
- **合并指定声音**：把男性说话人的人声和背景音乐合并为一条音轨，不要包含女性人声。
- **按大类合并**：将音频拆分为两条音轨，人声一条，音乐和音效合并为一条。

<span id="separation-sfx"></span>
### 音效与环境声提取

<span id="separation-sfx-specific"></span>
#### 具体描述目标

只需要某一种声音时，应直接说明具体目标。`环境音`、`动作声` 等宽泛描述可能包含多种声音；仅当你希望将全部非音乐类音效合并时，才使用「所有音效」。
**示例对比**：
| **✅推荐** | **❌不推荐** |
| --- | --- |
| 只把雨声提取为一条音轨，不要包含人声和背景音乐。 | 把环境音提取为一条音轨。 |

<span id="separation-sfx-acoustics"></span>
#### 描述声学动作与质感

不要只写视觉物体或场景名称。将声源或材质与动作、声音质感组合起来，有助于模型定位实际可听见的声音。

**示例对比**：
| **✅推荐：描述声学动作与质感** | **❌不推荐：仅描述物体或场景** |
| --- | --- |
| 刀剑的金属劈砍和撞击声，或拔剑时的金属摩擦声 | 刀或剑的声音 |
| 液体倒入杯中的咕嘟声，或玻璃杯清脆的碰撞声 | 杯子或水的声音 |
| 类似唱片刮擦的尖锐转场声 | 转场声 |
| 巨石滚动产生的低沉轰鸣声 | 洞穴或灾难声 |
| 球鞋摩擦地板产生的尖锐吱响 | 球员在场上移动的声音 |
| 木质或塑料玩具叮当碰撞的声音 | 玩具的声音 |



# Seed-Audio-1.5 教程

> 全部文档的索引见 [llms.txt](https://ark.volcengine.com/llms.txt)；在任一文档页面地址后追加 `.md` 可获取该页的 Markdown 版本。

Seed-Audio-1.5 是一款面向内容创作者的专业级多模态音频生成模型。可基于自然语言 Prompt、参考音频、参考视频或图片输入，端到端生成包含角色对白、情绪表达、环境音、音效与配乐的完整音频内容；支持文生音频、参考音频生音频、参考视频生音频、参考音视频生音频能力，并支持独立的分轨生成和视频翻配能力；覆盖广播剧、有声书、播客、品牌音频、影视短剧、漫剧等多类创作场景。本文介绍 Seed-Audio-1.5 的模型能力与使用方法，帮助您快速实现 [音频生成](/docs/generate-audio-api) 调用。

> **说明**
>
> Seed-Audio-1.5 已上线火山方舟，与视频生成、3D 生成等模型统一通过 Content Generation API 调用；Seed-Audio-1.0 仍由原产品独立提供，使用 OpenSpeech 接口。
> * 仍在使用 Seed-Audio-1.0 的用户：请参考 [Seed-Audio-1.0 使用文档](https://docs.volcengine.com/docs/6561/2550782?lang=zh)。
> * 从 1.0 升级到 1.5：请参考 [从 Seed-Audio-1.0 迁移到 1.5](/docs/migrate-from-seed-audio-1-0)。

**使用 Skill 快速上手**

<!--
Doubao Seed Audio 1.5 提供两个独立 Skill，可按需安装：

| Skill | 功能 | 适用任务 |
| --- | --- | --- |
| `seed-audio-1-5-pe` | 根据提示词规范优化提示词，不调用 API。适用于不会写声音提示词、已有台词但缺少表演说明或结构混乱的场景：您只需提供原始文字，Skill 会在保留台词与明确要求的前提下，补充可执行的表演、音乐、环境声、音效和时间组织描述。 | 文生音频、多模态参考生音频、音频分轨 |
| `seed-audio-1-5-api` | 调用方舟音频生成 API，单次调用执行一类任务 | 文生音频、多模态参考生音频、音频分轨、视频翻配 |

**提示词优化 Skill**

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-pe \
     --yes
   ```

2. 安装完成后，在 AI Agent 对话框中输入：

   ```text
   /seed-audio-1-5-pe + 待优化的提示词
   ```

**API 调用 Skill**

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-api \
     --yes
   ```

2. 安装完成后，在 AI Agent 对话框中输入：

   ```text
   /seed-audio-1-5-api + 你的音频生成任务
   ```
-->

| Skill | 功能 | 适用任务 |
| --- | --- | --- |
| `seed-audio-1-5-pe` | 根据提示词规范优化提示词，不调用 API。适用于不会写声音提示词、已有台词但缺少表演说明或结构混乱的场景：您只需提供原始文字，Skill 会在保留台词与明确要求的前提下，补充可执行的表演、音乐、环境声、音效和时间组织描述。 | 文生音频、多模态参考生音频、音频分轨 |

1. 运行以下命令安装 Skill。

   ```bash
   npx --yes skills@latest add "https://arkdocs.tos-cn-beijing.volces.com/skills/" \
     --skill seed-audio-1-5-pe \
     --yes
   ```

2. 在 Agent 对话框中输入以下内容，开始调试提示词。

   ```text
   请使用 seed-audio-1-5-pe Skill 优化以下提示词，只优化文字，不生成音频：
   <你的提示词内容>
   ```

<span id="quick-start"></span>
# 新手入门
帮助您快速完成第一次音频生成任务。

- **控制台**：无需编码，通过体验中心可视化上传参考素材、填写 prompt、调整参数。适合初次评估效果、非工程角色或快速验证创意的用户。
- **API 调用**：适合需要将音频生成能力集成到自有产品、批量生产或自动化工作流的开发者。

**选项：控制台**

[视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-tutorial-video.mp4)

**1. 准备工作**
1. **注册账号**：确保您拥有火山引擎账号并已 [登录](https://console.volcengine.com/)。
2. [**开通模型**](https://ark.volcengine.com/region:cn-beijing/openManagement?LLM=%7B%7D&advancedActiveKey=model&projectName=default&tab=ComputerVision)。

**2. 进入体验中心**
进入 [控制台体验中心](https://ark.volcengine.com/region:cn-beijing/experience/audio-generation?model=doubao-seed-audio-1-5-261128)。跟随控制台指引，体验文生音频 / 多模态参考生音频 / 音频分轨 / 视频翻配任务。

**选项：API 调用**

**1. 准备工作**
在开始之前，请确保您已经完成以下准备：
1. **注册账号**：确保您拥有火山引擎账号并已 [登录](https://console.volcengine.com/)。
2. **获取 API Key**：访问 [API Key 管理页面](https://ark.volcengine.com/region:cn-beijing/apikey)，点击 **创建 API Key**，并复制保存您的 API Key。注意请妥善保管您的 API Key，不要泄露给他人。
3. [**开通模型**](https://ark.volcengine.com/region:cn-beijing/openManagement?LLM=%7B%7D&advancedActiveKey=model&projectName=default&tab=ComputerVision)。

**2. 发起首次调用**

以「文生音频」为例，替换 `$ARK_API_KEY` 后执行以下命令：

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/contents/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -d '{
    "model": "doubao-seed-audio-1-5-261128",
    "content": [
      {
        "type": "text",
        "text": "音频以悠长线条合成器开始，电子鼓组进入，合成器铃类乐器点缀，整体营造舒缓优雅的音乐氛围。广告播音员（二十五岁左右年轻女子，声音优雅甜美，普通话，吐字清晰）语速慢、平缓、柔和且富有吸引力地说道：[2.7s:5.7s]“美丽的旅程，值得一个璀璨的开始。”广告播音员继续以专业、舒缓、有说服力的语调介绍产品，音量增大，语速稍有加快：[6.6s:18.9s]“Pocara 面霜，专为年轻肌肤定制的第一瓶高端养护。深海精粹与智能水润科技交融，瞬间渗透，24 小时超强锁水，让肌肤如晨露般透亮饱满。”句首伴随一声水流音效，随后出现两声短暂、轻微的水滴撞击声，紧接着出现一阵气泡声。广告播音员用清晰柔美但坚定的声音念出品牌名称和广告语：[22.1s:24.3s]“Pocara，开启你的高光时刻。”结尾响起一段空灵的风铃质感合成器音效。"
      }
    ],
    "output_format": "wav",
    "audio_config": {
      "sample_rate": 44100,
      "speech_rate": 0,
      "loudness_rate": 0,
      "pitch_rate": 0
    },
    "include": [
      "subtitles.srt",
      "subtitles.jsonl"
    ],
    "watermark": true
  }'
```

**3. 获取生成结果**
请求成功后，可通过 content.audios.**url** 下载生成的音频文件。URL 仅保存 24 小时，注意及时转存。

**4. 下一步**
在 [使用示例](/docs/seed-audio-1-5#basic-usage) 章节获取更多任务的调用示例。

<span id="model-advantage"></span>
# 模型优势

> 海量效果示例请访问 [控制台模型详情页](https://ark.volcengine.com/region:cn-beijing/model/detail?name=doubao-seed-audio-1-5)

<div style="min-height: 260px;">

**[生成时长翻倍](#audio-duration-control)**

* 音频生成时长上限由 2 min 延长至 6 min，无需多段拼接，章节级内容一次生成，长时音色一致不漂移。

</div>

<div style="min-height: 260px;">

**[多语种生成与翻配](#language-support)**

* 生成场景支持 21 个语种，视频翻配覆盖 30 个语种；核心语种保留英音 / 美音 / 印度英语等口音控制。

</div>

<div style="min-height: 260px;">

**[全模态参考素材扩容](#omni-reference-to-audio)**

* 参考素材由「1 张图 + 3 段音频」升级至「1 张图片 + 1 段视频 + 6 段音频」(图片不能与音频/视频同时传入)。
* 新增音视频参考（TAV2A）：结合参考视频画面与参考音频音色，按指定音色为视频配音。

</div>

<div style="min-height: 260px;">

**[全要素时间控制](/docs/seed-audio-1-5-prompt-guide)**

* 人声 + 音效 + BGM 整条时间线可控，通过 prompt 精确编排各元素的出现时机、持续时长与衔接节奏。

</div>

<div style="min-height: 260px;">

**[音频分轨](#separate-audio)**

* 一段音频可拆分为人声、音效、背景音等多条音轨，方便二次剪辑与后期处理。

</div>

<div style="min-height: 260px;">

**[视频翻配](#dubbing-video)**

* 支持 30 语种自动翻译配音，画面不变、音轨替换。
* 同步产出译文与原文字幕（srt / jsonl）。
* 可直接对接 Seedance 生成的视频，一站式完成视频生成和翻配。

</div>

<span id="model-capability"></span>
# 模型能力
Seed-Audio-1.5 模型支持的具体功能参见下表。

> **说明**
>
> Seed-Audio-1.5 是**非流式**模型，**不适合实时对话场景**。实时对话请使用豆包语音合成 2.0，接口文档参见
>  [双向流式语音合成 WebSocket](https://docs.volcengine.com/docs/6561/2550782?lang=zh)。

|模型名称 | |Seed-Audio-1.5 |
|---|---|---|
|Model ID | |doubao-seed-audio-1-5-261128 |
|**任务类型** |[文生音频](/docs/seed-audio-1-5#text-to-audio) |◉ |
|^^ |[多模态参考生音频](/docs/seed-audio-1-5#omni-reference-to-audio) |* 音频参考（**TA2A**）：文本 + 音频  <br/>* 图片参考（**TI2A**）：文本 + 图片  <br/>* 视频参考（**TV2A**）：文本 + 视频  <br/>* 音视频参考（**TAV2A**）：文本 + 音频 + 视频 |
|^^ |[音频分轨](/docs/seed-audio-1-5#separate-audio) |◉ |
|^^ |[视频翻配](/docs/seed-audio-1-5#dubbing-video) |◉ |
|**语种与音色** |生成场景语种 |21 种（覆盖中 / 英 / 日 / 韩 / 泰 / 阿等主流海外市场） |
|^^ |视频翻配语种 |30 种（源语言：中 / 英） |
|^^ |方言口音 |支持英音 / 美音 / 印度英语等主流海外口音；不支持纯方言 |
|^^ |多角色对白 |支持单 prompt 定义多角色，模型自动完成时序编排 |
|^^ |副语言嵌入 |支持在语音中嵌入笑声 / 叹息 / 停顿等副语言表达 |
|^^ |[长时音色一致性](/docs/seed-audio-1-5#speaker-preset) |支持音色注册，跨请求 / 长音频不漂移 |
|**时间戳控制** |全要素时间控制 |支持人声、音效、BGM 整条时间线可控。可通过 prompt 精确设定音频总时长、语音开始与结束时间，以及音效 / BGM 的出现时机、持续时长与衔接节奏。 |
|**输出规格** |输出音频时长 |单次 ≤ 6 min <br/>（音频分轨：单条音轨 ≤ 6 min，多条音轨累计 ≤ 36 min） |
|^^ |[输出音频格式](/docs/seed-audio-1-5#output-config) |wav / mp3 / pcm / ogg_opus |
|^^ |[字幕产物](/docs/seed-audio-1-5#subtitles) |srt / jsonl |
|^^ |[水印](/docs/seed-audio-1-5#watermark) |◉ |
|**参考素材数量上限** | |图片 ≤ 1 张，视频 ≤ 1 段，音频 ≤ 6 段 |

<span id="task-type-intro"></span>
# 任务类型速查
下表汇总 4 类任务的判定规则与输入输出，帮助您快速定位所属场景；各任务的介绍、效果预览、调用代码与注意事项详见下方 [使用示例](/docs/seed-audio-1-5#basic-usage) 章节。

> **说明**
>
> Seed-Audio-1.5 通过 **`content` 数组中素材的 `role` 字段** 区分任务类型，`role` 必须为每个素材显式指定，不提供默认值；同一次调用只能对应一种任务，混用不同任务的 `role` 会返回参数错误。

|任务类型 |判定规则(`content[].role`) |输入 |输出 |
|---|---|---|---|
|[文生音频](#text-to-audio) |只传提示词（`type=text`），不传参考素材，不涉及 `role` |提示词 |1 段音频  <br/>可选: 字幕（srt 句级 / jsonl 字级） |
|[多模态参考生音频](#omni-reference-to-audio) |参考素材的 `role` 按类型设为 `reference_audio` / `reference_image` / `reference_video` |提示词 + 以下 4 种参考素材组合之一:  <br/>* 1 张图片  <br/>* 1 段视频  <br/>* ≤6 段音频  <br/>* 1 段视频 + ≤6 段音频 |1 段音频  <br/>可选: 字幕（srt 句级 / jsonl 字级）  <br/>可选: 配音视频（仅 TV2A / TAV2A） |
|[音频分轨](#separate-audio) |音频的 `role` 设为 `separate_audio` |提示词 + 1 段音频 |多条音轨(最多 6 条) |
|[视频翻配](#dubbing-video) |视频的 `role` 设为 `dubbing_video` |1 段视频(+ `dubbing_config` 指定目标语种) |1 段音频  <br/>可选: 源语言与目标语言字幕（srt 与 jsonl 均为句级）  <br/>可选: 配音视频 |

<span id="basic-usage"></span>
# 使用示例

<span id="text-to-audio"></span>
## 文生音频

通过提示词描述目标内容，生成一段包含人声、背景音乐、音效与环境声的完整音频。适合旁白、广告、广播剧等从零创作场景。也可以单独生成纯音乐或环境音效。

> **说明**
>
> 生成纯音乐或环境音效时，无需提供台词。需要生成对白时，请在提示词中写明具体台词。模型不会自行补写台词。

* 提示词支持多语种，完整清单详见 [多语种支持](/docs/seed-audio-1-5#language-support)。
* 提示词编写要点详见 [提示词技巧](/docs/seed-audio-1-5#prompt-tips)。

|输入：文本 |输出：音频 |
|---|---|
|音频以悠长线条合成器开始，电子鼓组进入……（完整提示词见下方代码） |<audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-t2a-cn.wav" controls></audio> |

**选项：Curl**

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/contents/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -d '{
    "model": "doubao-seed-audio-1-5-261128",
    "content": [
      {
        "type": "text",
        "text": "音频以悠长线条合成器开始，电子鼓组进入，合成器铃类乐器点缀，整体营造舒缓优雅的音乐氛围。广告播音员（二十五岁左右年轻女子，声音优雅甜美，普通话，吐字清晰）语速慢、平缓、柔和且富有吸引力地说道：[2.7s:5.7s]“美丽的旅程，值得一个璀璨的开始。”广告播音员继续以专业、舒缓、有说服力的语调介绍产品，音量增大，语速稍有加快：[6.6s:18.9s]“Pocara 面霜，专为年轻肌肤定制的第一瓶高端养护。深海精粹与智能水润科技交融，瞬间渗透，24 小时超强锁水，让肌肤如晨露般透亮饱满。”句首伴随一声水流音效，随后出现两声短暂、轻微的水滴撞击声，紧接着出现一阵气泡声。广告播音员用清晰柔美但坚定的声音念出品牌名称和广告语：[22.1s:24.3s]“Pocara，开启你的高光时刻。”结尾响起一段空灵的风铃质感合成器音效。"
      }
    ],
    "output_format": "wav",
    "audio_config": {
      "sample_rate": 44100,
      "speech_rate": 0,
      "loudness_rate": 0,
      "pitch_rate": 0
    },
    "include": [
      "subtitles.srt",
      "subtitles.jsonl"
    ],
    "watermark": true
  }'
```

<span id="omni-reference-to-audio"></span>
## 多模态参考生音频

> **说明**
>
> 生成纯音乐或环境音效时，无需提供台词。需要生成对白时，请在提示词中写明具体台词。模型不会自行补写台词。

在提示词之外追加图片 / 视频 / 音频作为参考素材，让生成音频继承素材的音色、画面或节奏。适合复用现有素材、保持风格一致的创作场景。按素材组合分为以下 4 种子任务：

|子任务 |输入 |说明 |
|---|---|---|
|**音频参考（TA2A）** |文本 + 最多 6 段参考音频 |模型克隆参考音频的音色，按提示词生成目标内容，支持多角色对白与情感 / 语速 / 节奏控制。 |
|**视频参考（TV2A）** |文本 + 1 段视频（有无音轨均可） |模型识别画面内容、人物动作、场景节奏与提示词，生成完整音频（配音 + 音效 + 配乐）。 |
|**音视频参考（TAV2A）** |文本 + 1 段视频 + 最多 6 段参考音频 |在 TV2A 基础上叠加参考音频，按指定音色为视频生成配音配乐，并克隆参考音频的音色与副语言表现。 |
|**图片参考（TI2A）** |文本 + 1 张人物图片 |模型从图片中提取人物特征匹配对应音色，按提示词生成音频。 |

* 提示词编写要点详见 [提示词技巧](/docs/seed-audio-1-5#prompt-tips)。
* 提示词支持多语种，完整清单详见 [多语种支持](/docs/seed-audio-1-5#language-support)。
* 各模态输入要求详见 [多模态输入](/docs/seed-audio-1-5#input-material-limits)。

**TV2A / TAV2A 典型用法**

* **用法 1｜基于视频参考配音**：模型根据视频的画面内容、人物动作、场景节奏与提示词生成完整音频。
* **用法 2｜针对 AIGC 视频提升音频效果**：为 AIGC 生成的视频重新生成更贴合画面节奏的配音、音效与配乐，补齐生成视频的最后一环。
* **用法 3｜结合参考音频替换视频音色**：在参考视频基础上叠加参考音频，按指定音色为视频重新配音，支持同语种参考与跨语种参考（如英语 → 墨西哥西语）。

<span id="tav2a-example"></span>
### 音视频参考（视频配音）

以下展示音视频参考（TAV2A）示例：输入提示词、参考视频和参考音频，按参考音频的音色为视频配音。

|输入：文本 |输入：视频、音频 |输出：视频、音频 |
|---|---|---|
|旁白必须绑定参考音频中的人物音色……（完整提示词见下方代码） |**参考视频**<br/>[视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-tav2a-reference-video.mp4)<br/>**参考音频**<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-tav2a-reference-audio.wav" title="参考旁白音频" controls></audio> |**生成视频**<br/>[视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-tav2a-output-video.mp4)<br/>**生成音频**<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-tav2a-output-audio.wav" title="生成后的怀表旁白音频" controls></audio> |

**选项：Curl**

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/contents/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -d '{
    "model": "doubao-seed-audio-1-5-261128",
    "content": [
      {
        "type": "text",
        "text": "旁白必须绑定 @音频1，所有旁白台词均使用该参考人物音色。旁白使用 @音频1 的音色，按下文指定的年龄感、语气和节奏演绎。\n\n[0.000s:7.000s]极轻、温暖、克制的钢琴，弦乐与木管纯器乐配乐从开场响起，柔和中低音弦乐持续铺底，单簧管奏出稀疏、带呼吸感的短旋律，音乐微弱可闻。背景是安静柔软的室内底声，指腹擦过旧金属表壳，垂下的表链随手势产生极轻、零散的金属细响。<end_of_timestamp>旁白（@音频1，约40岁的女性，温润自然的女中音，带细微沙哑和松软的气声，咬字清楚，句尾轻轻落下，语气亲近朴实，像在灯下向家人讲旧事）说道：“出发那天，我只带走了一只箱子，和这块表。”双手把怀表轻放在铺着老照片的桌面，发出被纸张缓冲的细小接触声，照片轻擦，表链落下后零星轻响并自然消退。音乐持续铺底，单簧管旋律继续延伸，弦乐和声轻轻收紧。环境自然衔接门外细雨与檐下滴水，年轻男子低头合上怀表，发出清脆的金属碰撞声，将表收进胸前衣襟，传来柔软衣料摩擦和表链滑入衣内的细响，伴随极为轻微的呼吸与衣料声。男子转身走向门外，脚步从室内地面移向门槛，逐渐远去。[7.000s:23.000s]弦乐和声保持轻轻收紧，木管旋律暂时稀疏，音乐连续延伸不中断。脚步与雨声逐渐退到远景，木质店堂的安静底声进入，门外仅有低低的街巷活动声，没有可辨识的交谈。<end_of_timestamp>旁白（低声回望，带一点漂泊后的平静）说道：“过了海，我在陌生的街巷里，带着它过了很多年。”男子把怀表挂到柜台旁的木柱上，表链绷紧，金属挂环与支点轻轻接触，摆动渐止后归于安静。随后手掌移向账本，纸页擦动，拨动算盘，木珠短促、干燥、轻重自然的拨珠声随手指动作清晰出现，背景人物走动与整理物件的声音轻而远。弦乐持续铺底，单簧管短旋律缓缓回归。旁白（温厚，平实中带眷恋）说道：“后来，它陪我开店、成家，也陪我慢慢老去。”年老的男子继续拨动算盘，门外自行车经过时仅有一阵轻微滚轮声掠过并远去。男子停下手、抬头，再伸手取下挂着的怀表；算盘声随动作停止，表链与挂点轻碰，衣袖擦过柜台边缘。取表时周围声音轻轻退后，突出这一下细小接触。镜头移向家人围坐的饭桌，店堂背景自然过渡为温暖的用餐声：筷子轻碰瓷碗、碗底轻触桌面、衣袖移动，以及极轻、无可辨词句的含笑气息。男子拿起怀表，伸手递向孩子，衣料轻擦，表链随动作轻轻滑动。弦乐和木管增加一点暖意，保持小编制和低音量。旁白（温润微哑，声音更轻，在最后半句前自然停顿）说道：“等它落进孩子手里，我才明白——带走的不是时间，是家。”怀表轻放进孩子张开的掌心，接触柔软、细微，没有坚硬撞击；表链滑落，在表壳边缘留下极轻的一两下金属碰触。成年人的手轻覆孩子掌心后移开，保留皮肤与袖口的细微摩擦。最后配乐以轻柔、安定、略带眷恋的和声持续，尾音自然延展、缓慢衰减。"
      },
      {
        "type": "video_url",
        "video_url": {
          "url": "https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-tav2a-reference-video.mp4"
        },
        "role": "reference_video"
      },
      {
        "type": "audio_url",
        "audio_url": {
          "url": "https://arkdocs.tos-cn-beijing.volces.com/files/audio-generation/seed-audio-1-5-tav2a-reference-audio.wav"
        },
        "role": "reference_audio"
      }
    ],
    "output_format": "wav",
    "audio_config": {
      "sample_rate": 44100,
      "speech_rate": 0,
      "loudness_rate": 0,
      "pitch_rate": 0
    },
    "include": [
      "video_url",
      "subtitles.srt",
      "subtitles.jsonl"
    ],
    "watermark": true
  }'
```

<span id="separate-audio"></span>
## 音频分轨

输入一段音频并用提示词指定拆分策略，输出人声、音效、背景音乐等最多 6 条音轨。适合二次剪辑、重新混音或后期处理场景。

> **说明**
>
> * 输出音轨按 `type` 分类：`speaker`（人声）、`sfx`（音效）、`bgm`（背景音）、`composite`（复合轨）。每条分轨附 `description` 字段说明内容。
> * 在提示词中明确要求合并多个音频类别时，模型将这些类别合并为一条复合轨`composite`。未指定合并时，模型仍返回单一类别的音轨。例如，提示词为“请把音频拆分成两轨，人声一轨，音乐和音效一轨”时，则第一条音轨的`type` 返回`speaker`，第二条音轨的 `type` 返回 `composite`。
> * 平台按实际输出音频总时长计费，不按复合轨包含的类别数重复计费。
> * 音频分轨仅支持输入一段待分轨音频，不支持输入音色 ID、图片、视频；不支持输出字幕文件；不支持调节语速、音量、音调。

|输入：文本 |输入：音频 |输出：多条音轨 |
|---|---|---|
|请将这段音频分成三轨：所有人声和说话声一轨；所有背景音乐一轨；所有非音乐类音效一轨。 |<audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-separate-zh-ac47febb38b0-input.wav" title="待分轨音频" controls></audio> |**人声**<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-separate-zh-ac47febb38b0-speaker.wav" title="人声音轨" controls></audio><br/>**背景音乐**<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-separate-zh-ac47febb38b0-bgm.wav" title="背景音乐音轨" controls></audio><br/>**非音乐类音效**<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-separate-zh-ac47febb38b0-sfx.wav" title="非音乐类音效音轨" controls></audio> |

**选项：Curl**

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/contents/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -d '{
    "model": "doubao-seed-audio-1-5-261128",
    "content": [
      {
        "type": "text",
        "text": "请将这段音频分成三轨：所有人声和说话声一轨；所有背景音乐一轨；所有非音乐类音效一轨。"
      },
      {
        "type": "audio_url",
        "audio_url": {
          "url": "https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-separate-zh-ac47febb38b0-input.wav"
        },
        "role": "separate_audio"
      }
    ],
    "output_format": "wav",
    "audio_config": {
      "sample_rate": 44100
    },
    "watermark": true
  }'
```

<span id="dubbing-video"></span>
## 视频翻配

输入一段带音轨的视频，模型克隆原说话人的音色、情绪与副语言特征，生成目标语言配音。配音时长匹配画面时间戳，翻配过程仅替换音轨、不修改画面，并支持输出源语言与目标语言字幕。适用于视频出海与多语种本地化场景。

* **支持语种**：支持将中文或英文源视频翻配为 30 个目标语种。翻配时，通过 `dubbing_config.target_language` 指定目标语言，完整清单详见 [多语种支持](/docs/seed-audio-1-5#language-support)。
* **一键翻配 Seedance 视频**：支持直接翻配 [Doubao-Seedance-2.5 系列教程](/docs/seedance-2-5) 系列模型生成的视频，复用同一个方舟 API Key，快速生成多语种配音版本。

> **说明**
>
> * 建议传入带音轨的视频，无音轨输入会导致音色参考缺失，影响最终输出效果。
> * 视频翻配任务生成时长为 10 分钟级，请注意设置对应请求超时时间，避免任务异常中断。
> * 翻配字幕不支持合并回原视频。
> * 视频翻配的主体素材仅支持视频，不支持输入提示词、图片、音频；不支持调节语速、音量、音调。

根据是否已有完成翻译的目标语言字幕，选择以下翻配方式：

* **没有目标语言字幕**：使用 [自动翻译配音](#translate-and-dub)。模型先翻译源视频中的语音，再按译文配音。
* **已有目标语言字幕**：使用 [按目标语言字幕配音](#dub-with-custom-subtitle)。模型跳过翻译，直接按字幕文本和时间轴配音。

<span id="translate-and-dub"></span>
### 自动翻译配音

模型自动识别源视频中的中文或英文语音，将原文翻译为指定的目标语言，再按译文配音。该方式支持通过 `dubbing_config.glossaries` 传入术语词或热词列表（最多 20 个词对），保障品牌名、人名等专有名词的翻译与识别准确性。

* **术语词**（`source ≠ target`）：指定翻译对应关系，让模型按此翻译。例如 `方舟` → `Ark`，用于提升翻译准确率。
* **热词**（`source = target`）：提高该词的识别权重。例如 `方舟` → `方舟`，用于提升识别准确率。

|输入：源视频 |输出：翻配视频、音频 |
|---|---|
|[视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-dubbing-input-en.mp4) |[视频](https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-dubbing-output-fr.mp4)<br/><audio src="https://arkdocs.tos-cn-beijing.volces.com/audio/audio-generation/seed-audio-1-5-dubbing-output-fr.wav" controls></audio> |

以下 cURL 示例将英语视频自动翻配为法语视频。

**选项：Curl**

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/contents/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -d '{
    "model": "doubao-seed-audio-1-5-261128",
    "content": [
      {
        "type": "video_url",
        "video_url": {
          "url": "https://arkdocs.tos-cn-beijing.volces.com/videos/audio-generation/seed-audio-1-5-dubbing-input-en.mp4"
        },
        "role": "dubbing_video"
      }
    ],
    "dubbing_config": {
      "target_language": "fr"
    },
    "output_format": "wav",
    "audio_config": {
      "sample_rate": 44100
    },
    "include": [
      "video_url",
      "subtitles.srt",
      "subtitles.jsonl",
      "subtitles_source.srt",
      "subtitles_source.jsonl"
    ],
    "watermark": true
  }'
```

<span id="dub-with-custom-subtitle"></span>
### 按目标语言字幕配音

通过 `dubbing_config.custom_subtitle` 传入一份目标语言字幕。模型跳过翻译，严格按照字幕文本和时间轴配音，不改写文本、不重排时间轴，也不自动压缩或调整语速。

> **说明**
>
> * **字幕格式**：仅支持 UTF-8 编码的 SRT 文件，通过 URL 或 TOS URI 传入，不支持 Base64 编码。
> * **字幕内容**：字幕文本的语种必须与 `dubbing_config.target_language` 一致；每条字幕的结束时间与开始时间之差不得超过 15 秒。
> * **时间轴**：字幕时间戳不能为负数、乱序、重叠或超出视频时长，且每个分句的开始时间必须早于结束时间。
> * **互斥配置**：`custom_subtitle` 与 `glossaries` 不能同时传入。使用自定义字幕时，模型不再执行翻译，因此不支持术语词和热词。

```JSON
{
    "dubbing_config": {
        "target_language": "en",
        "custom_subtitle": {
            "format": "srt",
            "url": "https://example.com/target.srt"
        },
        "dialogue_enhancement": "medium"
    }
}
```

### 配置人声增强

以上两种方式均支持通过 `dubbing_config.dialogue_enhancement` 开启人声增强（无额外计费）。人声增强会在保留背景音乐和环境氛围的前提下压低背景音，使配音人声相对背景更清晰、更突出。

```JSON
{
    "dubbing_config": {
        "target_language": "en",
        "dialogue_enhancement": "medium"
    }
}
```

该参数支持以下档位：

|档位 |效果 |适用素材 |
|---|---|---|
|`off` |不做人声增强，为默认值 |口播、棚拍等人声清晰的素材 |
|`low` |轻度压低背景，背景听感基本不变 |背景音乐略大、环境安静的素材 |
|`medium` |有人声时减弱背景，停顿时恢复背景 |人声与背景音乐或环境声明显竞争的素材 |
|`high` |大幅压低背景，使人声最突出，但不完全移除背景 |街头、展会、活动现场等人声被噪声严重掩盖的素材 |

<span id="speaker-preset"></span>
## 引用固定音色

在多模态参考生音频任务中，Seed-Audio-1.5 支持通过音色 ID 引用固定音色。

* **避免重复上传原始音频**：一次配置、多次复用，减少每次请求的素材传输开销。
* **保障音色一致性**：同一 ID 对应同一音色特征，跨请求、跨场景保持稳定，避免长音频或多段拼接时的音色漂移。

Seed-Audio-1.5 支持两类音色：

* **预置音色**：平台预置的精品音色，以 speaker ID 唯一标识，引用格式为 `speaker://<SPEAKER_ID>`。
* **自有音色**：通过 Files API 注册的音色文件，以 file ID 唯一标识，引用格式为 `file://<FILE_ID>`。

### 使用预置音色
使用平台预置的精品音色，精品音色详情（speaker ID、试听样例等）请参考 [豆包语音合成模型 2.0 音色列表](https://docs.volcengine.com/docs/DoubaoVoice/Tonelist-1?lang=zh)。

**使用方式**：将挑选好的 `speaker_id` 拼进 `speaker://` 前缀，传入音频生成 API 的 `content.audio_url.url` 字段：

```JSON
{
  "type": "audio_url",
  "audio_url": { "url": "speaker://zh_female_vv_uranus_bigtts" },
  "role": "reference_audio"
}
```

### 使用自有音色

通过 Files API 注册自有音色，再在音频生成 API 请求中引用。

**步骤 1：通过 Files API 注册音色**

调用 Files API 上传自有音频文件，传入 `purpose=voice` 标记文件用于音色注册。

**选项：Curl**

```Bash
curl https://ark.cn-beijing.volces.com/api/v3/files \
  -H "Authorization: Bearer $ARK_API_KEY" \
  -F 'purpose=voice' \
  -F 'model=doubao-seed-audio-1-5-261128' \
  -F 'file=@/Users/xxx/demo/voice_sample.wav' \
  -F 'description=中文青年女性，甜美' \
  -F 'expire_at=-1'
```

> **说明**
>
> * 账号默认最多注册 1000 个音色文件，同时受全局 20 GB 总容量限制。
> * `purpose=voice` 时，文件仅支持存储至方舟平台默认托管存储空间，不支持用户指定火山引擎 TOS 存储桶。

关键字段：

* `purpose=voice`：固定值，标记文件用于音色注册。
* `model`：必传。取值与 Seed-Audio-1.5 的 Model ID 保持一致（`doubao-seed-audio-1-5-261128`）。
* `file`：本地音频文件，格式支持 wav / mp3；单文件 ≤ 15 MB，时长 [2, 30] s。

调用成功后返回标准 File Object，`id` 采用 `file-v-` 前缀，作为后续生成请求的音色引用：

```JSON
{
    "object": "file",
    "id": "file-v-20260825114827-6****",
    "purpose": "voice",
    "model": "doubao-seed-audio-1-5-261128",
    "description": "中文青年女性，甜美",
    "filename": "voice_sample.wav",
    "bytes": 695110,
    "mime_type": "audio/wav",
    "created_at": 1787629707,
    "expire_at": -1,
    "status": "active"
}
```

请妥善保存返回的 `id`，后续查询、删除以及生成请求都使用同一个 `id`。Files API 接口详见 [上传文件](/docs/upload-files-api)。

**步骤 2：在音频生成 API 中引用**

将上一步得到的 `id` 拼进 `file://` 前缀，传入 `content.audio_url.url` 字段：

```JSON
{
  "type": "audio_url",
  "audio_url": { "url": "file://file-v-20260825114827-6****" },
  "role": "reference_audio"
}
```

> **说明**
>
> * 音色文件删除或过期后，对应 `id` 立即失效，生成请求中引用会返回错误。
> * 一次请求中，可同时使用预置音色与自有音色。注意音色也会占用参考音频的额度（音频 + 音色 ≤ 6 段）。

<span id="output-config"></span>
## 输出配置
通过 API 参数控制输出音频的格式、采样率、语音效果参数，以及是否输出成品视频、字幕文件和水印。

```JSON
{
    "output_format": "wav",
    "audio_config": {
        "sample_rate": 44100,
        "speech_rate": 0,
        "loudness_rate": 0,
        "pitch_rate": 0
    },
    "include": [
        "video_url",
        "subtitles.srt",
        "subtitles.jsonl",
        "subtitles_source.srt",
        "subtitles_source.jsonl"
    ],
    "watermark": true
}
```

<span id="output-format"></span>
### 音频格式与采样率

通过以下参数控制输出音频的封装格式和采样率。

* **output_format**：输出音频格式，可选 `wav` / `mp3` / `pcm` / `ogg_opus`，默认 `wav`。
* **audio_config.sample_rate**：输出采样率（Hz）。
  * `wav` / `mp3` / `pcm` 支持 8000 / 16000 / 24000 / 32000 / 44100 / 48000，默认 44100。
  * `ogg_opus` 仅支持 48000。

  ```JSON
  {
      "output_format": "wav",
      "audio_config": {
          "sample_rate": 44100
      }
  }
  ```

<span id="speech-params"></span>
### 语速、音量、音调

**文生音频**与**多模态参考生音频**任务，支持在 `audio_config` 中传入以下参数，控制生成语音的语速、音量和音调。

* **speech_rate**：语速，取值越大，语速越快。取值范围 [-50, 100]。`100` 约为 2 倍速，`-50` 约为 0.5 倍速，默认 `0`（不调整）。
* **loudness_rate**：音量，取值越大，音量越大。取值范围 [-50, 100]。`100` 约为 2 倍音量，`-50` 约为 0.5 倍音量，默认 `0`。
* **pitch_rate**：音调，取值越大，音调越高。取值范围 [-12, 12]，默认 `0`。

```JSON
{
    "audio_config": {
        "speech_rate": 0,
        "loudness_rate": 0,
        "pitch_rate": 0
    }
}
```

<span id="include-video"></span>
### 输出成品视频

**视频翻配**与含视频参考的**多模态参考生音频（TV2A / TAV2A）** 任务，可通过 `include.video_url` 同步输出配音后的成品视频；不传该字段时仅输出音频。成品视频格式与输入视频保持一致。

> **说明**
>
> 输出成品视频时，请勿传入 `audio_config.speech_rate` 调整语速：变速只作用于音频轨道，视频画面仍为原速，会造成音画不同步。

```JSON
{
    "include": ["video_url"]
}
```

<span id="subtitles"></span>
### 字幕产物

**文生音频**、**多模态参考生音频**与**视频翻配**任务，支持通过 `include` 指定输出字幕文件。

* **subtitles.srt** / **subtitles.jsonl**：生成语言字幕。
  * 生成场景（文生音频、多模态参考生音频）：SRT 为句级时间戳，JSONL 为字级时间戳。
  * 视频翻配场景：SRT 与 JSONL 均为句级时间戳。
* **subtitles_source.srt** / **subtitles_source.jsonl**：源语言字幕（SRT 与 JSONL 均为句级时间戳），仅视频翻配任务支持。

```JSON
{
    "include": [
        "subtitles.srt",
        "subtitles.jsonl",
        "subtitles_source.srt",
        "subtitles_source.jsonl"
    ]
}
```

<span id="watermark"></span>
### 水印
通过 `watermark` 控制是否在生成音频中添加水印.
* true：在音频结尾添加音频节奏标识。
* false（默认）：不添加水印。

```JSON
{
    "watermark": true
}
```

<span id="prompt-tips"></span>
# 提示词技巧

**生成场景**（文生音频、多模态参考生音频）注意在提示词中写清以下信息：

* **台词内容**：将每个角色的台词完整写入提示词，模型据此生成人声。
* **语言与说话人**：指定使用的语种，以及说话人的性别、年龄、音色等特征。
* **情绪与语速**：说明整体或分句的情绪基调与朗读节奏。
* **音乐与音效**：如需背景音乐或音效，补充风格、情绪与出现时机。
* **多说话人**：多参考音频场景需固定音频顺序，并在提示词中通过「@音频1」「@音频2」等方式引用对应的参考音频，明确各角色的音色来源。
* **视频参考**：TV2A / TAV2A 场景中，提示词直接描述要生成的音频内容即可，不支持用「@视频」等方式在提示词中引用视频，模型会自动读取传入的视频画面。

完整的提示词编写指南及案例详见 [Seed-Audio-1.5 提示词指南](/docs/seed-audio-1-5-prompt-guide)。

<span id="language-support"></span>
# 多语种支持

Seed-Audio-1.5 覆盖多语种的生成与翻配。**生成场景**（文生音频、多模态参考生音频）与**视频翻配场景**支持的语种存在差异。

## 生成场景

适用于文生音频与多模态参考生音频。

支持以下 **21** 个语种：

中 `zh`、英 `en`、日 `ja`、韩 `ko`、墨西哥西班牙语 `es-MX`、德 `de`、法 `fr`、巴葡 `pt-BR`、泰 `th`、印尼 `id`、越南 `vi`、马来 `ms`、阿语 `ar`、西班牙西语 `es-ES`、葡葡 `pt-PT`、菲律宾语 `fil`、意大利语 `it`、俄罗斯语 `ru`、荷兰语 `nl`、波兰语 `pl`、土耳其语 `tr`

## 视频翻配场景

支持将 **中 `zh`** 或 **英 `en`** 源视频翻配至以下 30 个目标语种：

中 `zh`、英 `en`、日 `ja`、韩 `ko`、德 `de`、法 `fr`、巴葡 `pt-BR`、泰 `th`、印尼 `id`、越南 `vi`、马来 `ms`、菲律宾语 `fil`、意大利语 `it`、俄罗斯语 `ru`、荷兰语 `nl`、波兰语 `pl`、土耳其语 `tr`、瑞典语 `sv`、西班牙西语 `es-ES`、墨西哥西班牙语 `es-MX`、阿语 `ar`、葡葡 `pt-PT`、芬兰 `fi`、丹麦 `da`、挪威 `no`、捷克 `cs`、匈牙利 `hu`、希腊 `el`、罗马尼亚 `ro`、印度 `hi`

<span id="usage-limits"></span>
# 使用限制

<span id="input-material-limits"></span>
## 多模态输入

**文本提示词**
* 最长支持 10000 字符，每个汉字、字母、数字或符号计为一个字符，超过部分自动截断。
* 每次请求最多传入 1 条。

> **说明**
>
> 生成纯音乐或环境音效时，无需提供台词。需要生成对白时，请在提示词中写明具体台词。模型不会自行补写台词。

**音频要求**
* 传入方式：
  * **参考音频**：音频 URL、音频 Base64 编码。
  * **参考音色**：speaker ID（引用 `speaker://<SPEAKER_ID>`）、file ID（通过 Files API 注册后引用 `file://<FILE_ID>`）。
* 格式：wav、mp3。
* 参考生成场景：
  * 单个音频不超过 15 MB；Base64 受请求体 128 MB 限制，仅适合小文件，大体积音频推荐使用 URL 传入。
  * 单个音频时长 [2, 30] s，最多传入 6 段参考音频（含音色 ID），所有音频总时长不超过 180 s。
* 音频分轨场景：
  * 单个音频不超过 90 MB；Base64 受请求体 128 MB 限制，仅适合小文件，大体积音频推荐使用 URL 传入。
  * 单个音频时长 [2, 360] s，仅支持传入 1 段音频。

**图片要求**
* 传入方式：图片 URL、图片 Base64 编码。
* 格式：jpeg、png、webp、bmp、tiff、gif、heic、heif。
* 单张图片尺寸：
  * 宽高比（宽/高）：[0.4, 2.5]
  * 宽高长度（px）：[300, 6000]
* 大小：单张图片不超过 10 MB；Base64 受请求体 128 MB 限制，仅适合小文件，大体积图片推荐使用 URL 传入。
* 图片数量：最多 1 张。
* 图片不能与音频/视频同时传入。

**视频要求**
* 传入方式：视频 URL（HTTP/HTTPS 或 TOS URI）。
* 格式：mp4、mov。
* 分辨率：360p / 480p / 720p / 1080p。
* 时长：单个视频时长 [4, 360] s。
* 单个视频尺寸：
  * 宽高比（宽/高）：[0.4, 2.5]
  * 宽高长度（px）：[300, 6000]
  * 总像素数：[480×360=172800, 2206×946=2086876]，即宽和高的乘积符合 [172800, 2086876] 的区间要求。
* 大小：
  * HTTP/HTTPS URL：单个视频不超过 200 MB。
  * TOS URI：单个视频不超过 1 GB。文件需提前存入同账号、同 Project (和模型推理接入点属于同一 project)下完成授权的 TOS Bucket，详见 [TOS 授权说明](/docs/file-api#tos-authorization)。
* 帧率：[12, 60] FPS。
* 视频数量：最多 1 段。

<span id="storage-duration"></span>
## 保存时间
<!-- 任务记录：保存 7 天（同步接口不生成任务记录）。 -->
音频 / 视频 / 字幕 URL：保存 24 小时（超时后无法访问），下载次数上限 100 次，请及时下载或转存。

<span id="rate-limits"></span>
## 限流说明
同一主账号下，使用同一模型（不区分版本）的请求受到以下限制：
* **同步接口**：最大 RPM 120; 最大并发 5
<!-- * **异步接口**：10 并发数 + 600 RPM。 -->
<!--* **免费推理额度**：60 分钟。 -->

<span id="faq"></span>
## 常见问题

<span id="audio-duration-control"></span>
### 如何控制生成音频的时长？

不同任务类型的控制方式如下：

* **生成场景（文生音频和多模态参考生音频）**：在提示词中描述音频总时长，并可指定人声说话的具体时间段。
* **音频分轨**：输出音频时长由输入音频时长决定。
* **视频翻配**：输出音频时长由输入视频时长决定。

输出音频时长上限：

* 文生音频 / 多模态参考生音频 / 视频翻配：单次 ≤ 6 min（`usage.duration_ms` ≤ 360000）。
* 音频分轨：单条音轨 ≤ 6 min，多条音轨累计 ≤ 36 min（`usage.duration_ms` ≤ 2160000）。
