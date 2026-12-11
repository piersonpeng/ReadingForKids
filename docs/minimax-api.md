> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 创建异步语音合成任务

> 使用本接口，创建异步语音合成任务。

### 返回文件信息

#### txt 文件

输出文件如下所示

* 音频文件：文件格式遵从请求体设置
* 字幕文件：精确到句的字幕信息
* 额外信息 JSON 文件：音频文件相关的附加信息

#### json 文件

* `title`，若该字段为空，则不输出该字段的文件
  * 音频文件：文件格式遵从请求体设置
  * 字幕文件：精确到句的字幕信息
  * 额外信息 JSON 文件：音频文件相关的附加信息

* `content`，若该字段为空，则不输出该字段的文件
  * 音频文件：文件格式遵从请求体设置
  * 字幕文件：精确到句的字幕信息
  * 额外信息 JSON 文件：音频文件相关的附加信息

* `extra`，若该字段为空，则不输出该字段的文件
  * 音频文件：文件格式遵从请求体设置
  * 字幕文件：精确到句的字幕信息
  * 额外信息 JSON 文件：音频文件相关的附加信息


## OpenAPI

````yaml /api-reference/speech/t2a-async/api/openapi.json POST /v1/t2a_async_v2
openapi: 3.1.0
info:
  title: MiniMax T2A Async API
  description: >-
    MiniMax Text-to-Audio Async API with support for long text processing and
    task querying
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/t2a_async_v2:
    post:
      tags:
        - Text to Audio
      summary: Text to Audio Async V2
      operationId: t2aAsyncV2
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: 请求体的媒介类型，请设置为 `application/json`，确保请求数据的格式为 JSON
          schema:
            type: string
            enum:
              - application/json
            default: application/json
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/T2AAsyncV2Req'
            examples:
              文本输入:
                value:
                  model: speech-2.8-hd
                  text: 真正的危险不是计算机开始像人一样思考(sighs)，而是人开始像计算机一样思考。计算机只是可以帮我们处理一些简单事务。
                  language_boost: auto
                  voice_setting:
                    voice_id: audiobook_male_1
                    speed: 1
                    vol: 1
                    pitch: 1
                  pronunciation_dict:
                    tone:
                      - 危险/dangerous
                  audio_setting:
                    audio_sample_rate: 32000
                    bitrate: 128000
                    format: mp3
                    channel: 2
                  voice_modify:
                    pitch: 0
                    intensity: 0
                    timbre: 0
                    sound_effects: spacious_echo
              文件输入:
                value:
                  model: speech-2.8-hd
                  text_file_id: text_file_id
                  language_boost: auto
                  voice_setting:
                    voice_id: audiobook_male_1
                    speed: 1
                    vol: 10
                    pitch: 1
                  pronunciation_dict:
                    tone:
                      - 草地/(cao3)(di1)
                  audio_setting:
                    audio_sample_rate: 32000
                    bitrate: 128000
                    format: mp3
                    channel: 2
                  voice_modify:
                    pitch: 0
                    intensity: 0
                    timbre: 0
                    sound_effects: spacious_echo
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/T2AAsyncV2Resp'
              examples:
                文本输入:
                  value:
                    task_id: 95157322514444
                    task_token: eyJhbGciOiJSUz
                    file_id: 95157322514444
                    usage_characters: 101
                    base_resp:
                      status_code: 0
                      status_msg: success
                文件输入:
                  value:
                    task_id: 95157322514444
                    task_token: eyJhbGciOiJSUz
                    file_id: 95157322514444
                    usage_characters: 101
                    base_resp:
                      status_code: 0
                      status_msg: success
components:
  schemas:
    T2AAsyncV2Req:
      type: object
      required:
        - model
        - text
        - text_file_id
        - voice_setting
      properties:
        model:
          type: string
          description: >-
            请求的模型版本，可选范围：`speech-2.8-hd`, `speech-2.8-turbo`, `speech-2.6-hd`,
            `speech-2.6-turbo`, `speech-02-hd`, `speech-02-turbo`,
            `speech-01-hd`, `speech-01-turbo`.
          enum:
            - speech-2.8-hd
            - speech-2.8-turbo
            - speech-2.6-hd
            - speech-2.6-turbo
            - speech-02-hd
            - speech-02-turbo
            - speech-01-hd
            - speech-01-turbo
        text:
          type: string
          description: >-
            待合成音频的文本，限制最长 5 万字符。和 `text_file_id` 二选一必填

            - 语气词标签：仅当模型选择 `speech-2.8-hd` 或 `speech-2.8-turbo`
            时，支持在文本中插入语气词标签。支持的语气词：`(laughs)`（笑声）、`(chuckle)`（轻笑）、`(coughs)`（咳嗽）、`(clear-throat)`（清嗓子）、`(groans)`（呻吟）、`(breath)`（正常换气）、`(pant)`（喘气）、`(inhale)`（吸气）、`(exhale)`（呼气）、`(gasps)`（倒吸气）、`(sniffs)`（吸鼻子）、`(sighs)`（叹气）、`(snorts)`（喷鼻息）、`(burps)`（打嗝）、`(lip-smacking)`（咂嘴）、`(humming)`（哼唱）、`(hissing)`（嘶嘶声）、`(emm)`（嗯）、`(whistles)`（口哨）、`(sneezes)`（喷嚏）、`(crying)`（抽泣）、`(applause)`（鼓掌）
        text_file_id:
          type: integer
          format: int64
          description: "待合成音频的文本文件 待合成音频的文本文件 id，单个文件长度限制小于 100 万字符，支持的文件格式：txt、zip。和 `text` 二选一必填，传入后自动校验格式。\n- **txt 文件**：长度限制 <1,000,000 字符。支持使用 <#x#> 标记自定义停顿。x 为停顿时长（单位：秒），范围 [0.01,99.99]，最多保留两位小数。注意停顿需设置在两个可以语音发音的文本之间，不可连续使用多个停顿标记\n- **zip 文件**：\n\t- 压缩包内需包含同一格式的 txt 或 json 文件。\n\t- json 文件格式：支持 [`title`, `content`, `extra`] 三个字段，分别表示标题、正文、附加信息。若三个字段都存在，则产出 3 组结果，共 9 个文件，统一存放在一个文件夹中。若某字段不存在或内容为空，则该字段不会生成对应结果"
        voice_setting:
          $ref: '#/components/schemas/T2AAsyncV2VoiceSetting'
        audio_setting:
          $ref: '#/components/schemas/T2AAsyncV2AudioSetting'
        pronunciation_dict:
          $ref: '#/components/schemas/T2AAsyncV2PronunciationDict'
        language_boost:
          type: string
          description: |-
            是否增强对指定的小语种和方言的识别能力。默认值为 `null`，可设置为 `auto` 让模型自主判断。

            注意：speech-01 和 speech-02 系列模型暂不支持 Persian、Filipino、Tamil 这三个语种。
          enum:
            - Chinese
            - Chinese,Yue
            - English
            - Arabic
            - Russian
            - Spanish
            - French
            - Portuguese
            - German
            - Turkish
            - Dutch
            - Ukrainian
            - Vietnamese
            - Indonesian
            - Japanese
            - Italian
            - Korean
            - Thai
            - Polish
            - Romanian
            - Greek
            - Czech
            - Finnish
            - Hindi
            - Bulgarian
            - Danish
            - Hebrew
            - Malay
            - Persian
            - Slovak
            - Swedish
            - Croatian
            - Filipino
            - Hungarian
            - Norwegian
            - Slovenian
            - Catalan
            - Nynorsk
            - Tamil
            - Afrikaans
            - auto
          default: null
        voice_modify:
          $ref: '#/components/schemas/VoiceModify'
        aigc_watermark:
          type: boolean
          description: 控制在合成音频的末尾添加音频节奏标识，默认值为 False。该参数仅对非流式合成生效
          default: false
    T2AAsyncV2Resp:
      type: object
      properties:
        task_id:
          type: string
          description: 当前任务的 ID
        file_id:
          type: integer
          format: int64
          description: >-
            任务创建成功后返回的对应音频文件的 ID。

            - 当任务完成后，可通过 file_id 调用
            [文件检索接口](/api-reference/file-management-retrieve) 进行下载

            - 当请求出错时，不返回该字段

            注意：返回的下载 URL 自生成起 9 小时（32,400 秒）内有效，过期后文件将失效，生成的信息便会丢失，请注意下载信息的时间
        task_token:
          type: string
          description: 完成当前任务使用的密钥信息
        usage_characters:
          type: integer
          description: 计费字符数
        base_resp:
          $ref: '#/components/schemas/BaseResp'
    T2AAsyncV2VoiceSetting:
      type: object
      required:
        - voice_id
      properties:
        voice_id:
          type: string
          description: "合成音频的音色编号。若需要设置混合音色，请设置 timbre_weights 参数，本参数设置为空值。支持系统音色、复刻音色以及文生音色三种类型，以下是部分最新的系统音色（ID），可查看 [系统音色列表](/faq/system-voice-id) 或使用 [查询可用音色 API](/api-reference/voice-management-get) 查询系统支持的全部音色\n\n - **中文**:\n\t- moss_audio_ce44fc67-7ce3-11f0-8de5-96e35d26fb85\n\t- moss_audio_aaa1346a-7ce7-11f0-8e61-2e6e3c7ee85d\n\t- Chinese (Mandarin)_Lyrical_Voice\n\t- Chinese (Mandarin)_HK_Flight_Attendant\n- **英文**:\n\t- English_Graceful_Lady\n\t- English_Insightful_Speaker\n\t- English_radiant_girl\n\t- English_Persuasive_Man\n\t- moss_audio_6dc281eb-713c-11f0-a447-9613c873494c\n\t- moss_audio_570551b1-735c-11f0-b236-0adeeecad052\n\t- moss_audio_ad5baf92-735f-11f0-8263-fe5a2fe98ec8\n\t- English_Lucky_Robot\n- **日文**:\n\t- Japanese_Whisper_Belle\n\t- moss_audio_24875c4a-7be4-11f0-9359-4e72c55db738\n\t- moss_audio_7f4ee608-78ea-11f0-bb73-1e2a4cfcd245\n\t- moss_audio_c1a6a3ac-7be6-11f0-8e8e-36b92fbb4f95"
        speed:
          type: number
          format: float
          description: 合成音频的语速，取值越大，语速越快。取值范围 `[0.5,2]`，默认值为1.0
          minimum: 0.5
          maximum: 2
          default: 1
        vol:
          type: number
          format: float
          description: 合成音频的音量，取值越大，音量越高。取值范围 `(0,10]`，默认值为 1.0
          exclusiveMinimum: 0
          maximum: 10
          default: 1
        pitch:
          type: integer
          description: 合成音频的语调，取值范围 `[-12,12]`，默认值为 0，其中 0 为原音色输出
          minimum: -12
          maximum: 12
          default: 0
        emotion:
          type: string
          description: "控制合成语音的情绪，参数范围 `[\"happy\", \"sad\", \"angry\", \"fearful\", \"disgusted\", \"surprised\", \"calm\", \"fluent\", \"whisper\"]`，分别对应 8 种情绪：高兴，悲伤，愤怒，害怕，厌恶，惊讶，中性，生动，低语 \r\n- 模型会根据输入文本自动匹配合适的情绪，一般无需手动指定  \r\n- 该参数仅对 `speech-2.8-hd`, `speech-2.8-turbo`, `speech-2.6-hd`, `speech-2.6-turbo`, `speech-02-hd`, `speech-02-turbo`, `speech-01-hd`, `speech-01-turbo` 模型生效 \r\n- 选项 `fluent`, `whisper` 仅对 `speech-2.6-turbo`, `speech-2.6-hd` 模型生效，`speech-2.8-hd`, `speech-2.8-turbo` 模型不支持 `whisper`"
          enum:
            - happy
            - sad
            - angry
            - fearful
            - disgusted
            - surprised
            - calm
            - fluent
            - whisper
        english_normalization:
          type: boolean
          description: 支持英语文本规范化，开启后可提升数字阅读场景的性能，但会略微增加延迟，默认 false
          default: false
    T2AAsyncV2AudioSetting:
      type: object
      properties:
        audio_sample_rate:
          type: integer
          format: int64
          default: 32000
          description: >-
            生成音频的采样率。可选范围 `[8000，16000，22050，24000，32000，44100]`，默认为 `32000`。

            注意：当输出格式为 `opus` 时，仅支持 `[8000, 12000, 16000, 24000,
            48000]`，使用其他采样率会导致任务报错。
        bitrate:
          type: integer
          format: int64
          default: 128000
          description: >-
            生成音频的比特率。可选范围 `[32000，64000，128000，256000]`，默认值为 `128000`。该参数仅对
            `mp3` 格式的音频生效
        format:
          type: string
          description: >-
            生成音频的格式。可选范围 `[mp3, pcm, flac, wav, pcmu_raw, pcmu_wav, opus]`，默认值为
            `mp3`。`pcmu_raw` 与 `pcmu_wav` 为 G.711 μ-law 编码（采样率 8 kHz；`pcmu_raw`
            为无文件头裸数据，`pcmu_wav` 封装在 WAV 容器中）。`opus` 为 Ogg/Opus 编码，仅支持采样率 `[8000,
            12000, 16000, 24000, 48000]`，使用其他采样率会导致任务报错。
          enum:
            - mp3
            - pcm
            - flac
            - wav
            - pcmu_raw
            - pcmu_wav
            - opus
          default: mp3
        channel:
          type: integer
          format: int64
          default: 2
          description: 生成音频的声道数。可选范围：`[1,2]`，其中 `1` 为单声道，`2` 为双声道，默认值为 2
    T2AAsyncV2PronunciationDict:
      type: object
      properties:
        tone:
          type: array
          description: |-
            定义需要特殊标注的文字或符号对应的注音或发音替换规则。在中文文本中，声调用数字表示：
            一声为 1，二声为 2，三声为 3，四声为 4，轻声为 5
            示例如下：
            `["燕少飞/(yan4)(shao3)(fei1)", "omg/oh my god"]`
          items:
            type: string
    VoiceModify:
      type: object
      description: >-
        声音效果器设置。


        支持的音频格式：`mp3`、`wav`、`flac`。（其他格式如 `pcm`、`pcmu_raw`、`pcmu_wav`、`opus`
        不支持，传入会返回参数错误。）
      properties:
        pitch:
          type: integer
          description: >-
            音高调整（低沉/明亮），范围 [-100,100]，数值接近 -100，声音更低沉；接近 100，声音更明亮


            ![pitch
            adjustment](https://filecdn.minimax.chat/public/5d210c47-4236-4e81-893b-16cc1ef0302d.png)
          minimum: -100
          maximum: 100
        intensity:
          type: integer
          description: >-
            强度调整（力量感/柔和），范围 [-100,100]，数值接近 -100，声音更刚劲；接近 100，声音更轻柔


            ![intensity
            adjustment](https://filecdn.minimax.chat/public/862d493e-71d5-4d1f-b7c3-9ac51890631b.png)
          minimum: -100
          maximum: 100
        timbre:
          type: integer
          description: >-
            音色调整（磁性/清脆），范围 [-100,100]，数值接近 -100，声音更浑厚；数值接近 100，声音更清脆


            ![timbre
            adjustment](https://filecdn.minimax.chat/public/5f0e6cae-363a-452b-8d42-fbc4ef5a0510.png)
          minimum: -100
          maximum: 100
        sound_effects:
          type: string
          description: |-
            音效设置，单次仅能选择一种，可选值：
            1. spacious_echo（空旷回音）
            2. auditorium_echo（礼堂广播）
            3. lofi_telephone（电话失真）
            4. robotic（电音）
          enum:
            - spacious_echo
            - auditorium_echo
            - lofi_telephone
            - robotic
    BaseResp:
      type: object
      description: 本次请求的状态码及其详情
      required:
        - status_code
        - status_msg
      properties:
        status_code:
          type: integer
          format: int64
          description: |-
            状态码

            - `0`: 正常
            - `1002`: 限流
            - `1004`: 鉴权失败
            - `1039`: 触发 TPM 限流
            - `1042`: 非法字符超10%
            - `2013`: 参数错误

            更多内容可查看 [错误码查询列表](/api-reference/errorcode) 了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 查询语音生成任务状态

> 使用本接口，查询异步语音合成任务状态。

**注：该 API 限制每秒最多查询 10 次。**


## OpenAPI

````yaml /api-reference/speech/t2a-async/api/openapi.json GET /v1/query/t2a_async_query_v2
openapi: 3.1.0
info:
  title: MiniMax T2A Async API
  description: >-
    MiniMax Text-to-Audio Async API with support for long text processing and
    task querying
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/query/t2a_async_query_v2:
    get:
      tags:
        - Text to Audio
      summary: Query T2A Async V2 Task Status
      operationId: t2aAsyncV2Query
      parameters:
        - name: task_id
          in: query
          required: true
          description: 任务 ID，提交任务时返回的信息
          schema:
            type: integer
            format: int64
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/T2AAsyncV2QueryResp'
components:
  schemas:
    T2AAsyncV2QueryResp:
      type: object
      properties:
        task_id:
          type: integer
          format: int64
          description: 任务 ID
        status:
          type: string
          description: |-
            该任务的当前状态。

            - **Processing**: 该任务正在处理中
            - **Success**: 该任务已完成
            - **Failed**: 任务失败
            - **Expired**: 任务已过期
          enum:
            - success
            - failed
            - expired
            - processing
        file_id:
          type: integer
          format: int64
          description: >-
            任务创建成功后返回的对应音频文件的 ID。

            - 当任务完成后，可通过 file_id 调用
            [文件检索接口](/api-reference/file-management-retrieve) 进行下载

            - 当请求出错时，不返回该字段

            注意：返回的下载 URL 自生成起 9 小时（32,400 秒）内有效，过期后文件将失效，生成的信息便会丢失，请注意下载信息的时间
        base_resp:
          $ref: '#/components/schemas/BaseResp'
      example:
        task_id: 95157322514444
        status: Processing
        file_id: 95157322514496
        base_resp:
          status_code: 0
          status_msg: success
    BaseResp:
      type: object
      description: 本次请求的状态码及其详情
      required:
        - status_code
        - status_msg
      properties:
        status_code:
          type: integer
          format: int64
          description: |-
            状态码

            - `0`: 正常
            - `1002`: 限流
            - `1004`: 鉴权失败
            - `1039`: 触发 TPM 限流
            - `1042`: 非法字符超10%
            - `2013`: 参数错误

            更多内容可查看 [错误码查询列表](/api-reference/errorcode) 了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````

> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 上传复刻音频

> 使用本接口上传用于复刻的音频文件。



## OpenAPI

````yaml /api-reference/speech/voice-cloning/api/upload-file.json POST /v1/files/upload
openapi: 3.1.0
info:
  title: MiniMax Voice Cloning API
  description: MiniMax Voice Cloning API with support for voice cloning and file upload
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/files/upload:
    post:
      tags:
        - Files
      summary: Upload File
      operationId: uploadFile
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: '请求体的媒介类型 `multipart/form-data` '
          schema:
            type: string
            enum:
              - multipart/form-data
            default: multipart/form-datan
      requestBody:
        description: ''
        content:
          multipart/form-data:
            schema:
              type: object
              required:
                - purpose
                - file
              properties:
                purpose:
                  type: string
                  description: |-
                    文件使用目的。取值及支持格式如下：
                    - `voice_clone`: 快速复刻原始文件，（支持mp3、m4a、wav格式）
                  default: voice_clone
                  enum:
                    - voice_clone
                  example: voice_clone
                file:
                  type: string
                  format: binary
                  description: |-
                    需要上传的文件。填写文件的路径地址 

                    支持上传的文件需遵从以下规范：
                    - 上传的音频文件格式需为：mp3、m4a、wav格式
                    - 上传的音频文件的时长最少应不低于10秒，最长应不超过5分钟
                    - 上传的音频文件大小需不超过20mb
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UploadFileResp'
components:
  schemas:
    UploadFileResp:
      type: object
      properties:
        file:
          $ref: '#/components/schemas/FileObject'
        base_resp:
          $ref: '#/components/schemas/UploadFileBaseResp'
      example:
        file:
          file_id: ${file_id}
          bytes: 5896337
          created_at: 1700469398
          filename: 复刻音频
          purpose: voice_clone
        base_resp:
          status_code: 0
          status_msg: success
    FileObject:
      type: object
      properties:
        file_id:
          type: integer
          format: int64
          description: 文件的唯一标识符
        bytes:
          type: integer
          format: int64
          description: 文件大小，以字节为单位
        created_at:
          type: integer
          format: int64
          description: 创建文件时的 Unix 时间戳，以秒为单位
        filename:
          type: string
          description: 文件的名称
        purpose:
          type: string
          description: 文件的使用目的
          enum:
            - voice_clone
    UploadFileBaseResp:
      type: object
      properties:
        status_code:
          type: integer
          description: |-
            状态码及其分别含义如下：
            - 0，请求成功
            - 1002，触发限流，请稍后再试
            - 1004，账号鉴权失败，请检查 API-Key 是否填写正确
            - 1008，账号余额不足
            - 1026，图片描述涉及敏感内容
            - 2013，传入参数异常，请检查入参是否按要求填写
            - 2049，无效的api key

            更多内容可查看错误码查询列表了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 上传示例音频

> 使用本接口上传示例音频文件，使用示例音频将有助于增强语音合成的音色相似度和稳定性。



## OpenAPI

````yaml /api-reference/speech/voice-cloning/api/upload-prompt.json POST /v1/files/upload
openapi: 3.1.0
info:
  title: MiniMax Voice Cloning API
  description: MiniMax Voice Cloning API with support for voice cloning and file upload
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/files/upload:
    post:
      tags:
        - Files
      summary: Upload File
      operationId: uploadFile
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: '请求体的媒介类型 `multipart/form-data` '
          schema:
            type: string
            enum:
              - multipart/form-data
            default: multipart/form-datan
      requestBody:
        description: ''
        content:
          multipart/form-data:
            schema:
              type: object
              required:
                - purpose
                - file
              properties:
                purpose:
                  type: string
                  description: |-
                    文件使用目的。取值及支持格式如下：
                    - __prompt_audio__: 快速复刻原始文件，（支持mp3、m4a、wav格式）
                  default: prompt_audio
                  enum:
                    - prompt_audio
                  example: prompt_audio
                file:
                  type: string
                  format: binary
                  description: |-
                    需要上传的文件。填写文件的路径地址 

                    支持上传的文件需遵从以下规范：
                    - 上传的音频文件格式需为：mp3、m4a、wav格式
                    - 上传的音频文件的时长小于8s
                    - 上传的音频文件大小需不超过20mb
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UploadFileResp'
components:
  schemas:
    UploadFileResp:
      type: object
      properties:
        file:
          $ref: '#/components/schemas/FileObject'
        base_resp:
          $ref: '#/components/schemas/UploadFileBaseResp'
      example:
        file:
          file_id: ${file_id}
          bytes: 5896337
          created_at: 1700469398
          filename: sample.mp3
          purpose: prompt_audio
        base_resp:
          status_code: 0
          status_msg: success
    FileObject:
      type: object
      properties:
        file_id:
          type: integer
          format: int64
          description: 文件的唯一标识符
        bytes:
          type: integer
          format: int64
          description: 文件大小，以字节为单位
        created_at:
          type: integer
          format: int64
          description: 创建文件时的 Unix 时间戳，以秒为单位
        filename:
          type: string
          description: 文件的名称
        purpose:
          type: string
          description: 文件的使用目的
          default:
            - prompt_audio
    UploadFileBaseResp:
      type: object
      properties:
        status_code:
          type: integer
          description: |-
            状态码及其分别含义如下：
            - 0，请求成功
            - 1002，触发限流，请稍后再试
            - 1004，账号鉴权失败，请检查 API-Key 是否填写正确
            - 1008，账号余额不足
            - 1026，图片描述涉及敏感内容
            - 2013，传入参数异常，请检查入参是否按要求填写
            - 2049，无效的api key

            更多内容可查看错误码查询列表了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````

> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 上传示例音频

> 使用本接口上传示例音频文件，使用示例音频将有助于增强语音合成的音色相似度和稳定性。



## OpenAPI

````yaml /api-reference/speech/voice-cloning/api/upload-prompt.json POST /v1/files/upload
openapi: 3.1.0
info:
  title: MiniMax Voice Cloning API
  description: MiniMax Voice Cloning API with support for voice cloning and file upload
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/files/upload:
    post:
      tags:
        - Files
      summary: Upload File
      operationId: uploadFile
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: '请求体的媒介类型 `multipart/form-data` '
          schema:
            type: string
            enum:
              - multipart/form-data
            default: multipart/form-datan
      requestBody:
        description: ''
        content:
          multipart/form-data:
            schema:
              type: object
              required:
                - purpose
                - file
              properties:
                purpose:
                  type: string
                  description: |-
                    文件使用目的。取值及支持格式如下：
                    - __prompt_audio__: 快速复刻原始文件，（支持mp3、m4a、wav格式）
                  default: prompt_audio
                  enum:
                    - prompt_audio
                  example: prompt_audio
                file:
                  type: string
                  format: binary
                  description: |-
                    需要上传的文件。填写文件的路径地址 

                    支持上传的文件需遵从以下规范：
                    - 上传的音频文件格式需为：mp3、m4a、wav格式
                    - 上传的音频文件的时长小于8s
                    - 上传的音频文件大小需不超过20mb
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UploadFileResp'
components:
  schemas:
    UploadFileResp:
      type: object
      properties:
        file:
          $ref: '#/components/schemas/FileObject'
        base_resp:
          $ref: '#/components/schemas/UploadFileBaseResp'
      example:
        file:
          file_id: ${file_id}
          bytes: 5896337
          created_at: 1700469398
          filename: sample.mp3
          purpose: prompt_audio
        base_resp:
          status_code: 0
          status_msg: success
    FileObject:
      type: object
      properties:
        file_id:
          type: integer
          format: int64
          description: 文件的唯一标识符
        bytes:
          type: integer
          format: int64
          description: 文件大小，以字节为单位
        created_at:
          type: integer
          format: int64
          description: 创建文件时的 Unix 时间戳，以秒为单位
        filename:
          type: string
          description: 文件的名称
        purpose:
          type: string
          description: 文件的使用目的
          default:
            - prompt_audio
    UploadFileBaseResp:
      type: object
      properties:
        status_code:
          type: integer
          description: |-
            状态码及其分别含义如下：
            - 0，请求成功
            - 1002，触发限流，请稍后再试
            - 1004，账号鉴权失败，请检查 API-Key 是否填写正确
            - 1008，账号余额不足
            - 1026，图片描述涉及敏感内容
            - 2013，传入参数异常，请检查入参是否按要求填写
            - 2049，无效的api key

            更多内容可查看错误码查询列表了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 上传示例音频

> 使用本接口上传示例音频文件，使用示例音频将有助于增强语音合成的音色相似度和稳定性。



## OpenAPI

````yaml /api-reference/speech/voice-cloning/api/upload-prompt.json POST /v1/files/upload
openapi: 3.1.0
info:
  title: MiniMax Voice Cloning API
  description: MiniMax Voice Cloning API with support for voice cloning and file upload
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/files/upload:
    post:
      tags:
        - Files
      summary: Upload File
      operationId: uploadFile
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: '请求体的媒介类型 `multipart/form-data` '
          schema:
            type: string
            enum:
              - multipart/form-data
            default: multipart/form-datan
      requestBody:
        description: ''
        content:
          multipart/form-data:
            schema:
              type: object
              required:
                - purpose
                - file
              properties:
                purpose:
                  type: string
                  description: |-
                    文件使用目的。取值及支持格式如下：
                    - __prompt_audio__: 快速复刻原始文件，（支持mp3、m4a、wav格式）
                  default: prompt_audio
                  enum:
                    - prompt_audio
                  example: prompt_audio
                file:
                  type: string
                  format: binary
                  description: |-
                    需要上传的文件。填写文件的路径地址 

                    支持上传的文件需遵从以下规范：
                    - 上传的音频文件格式需为：mp3、m4a、wav格式
                    - 上传的音频文件的时长小于8s
                    - 上传的音频文件大小需不超过20mb
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UploadFileResp'
components:
  schemas:
    UploadFileResp:
      type: object
      properties:
        file:
          $ref: '#/components/schemas/FileObject'
        base_resp:
          $ref: '#/components/schemas/UploadFileBaseResp'
      example:
        file:
          file_id: ${file_id}
          bytes: 5896337
          created_at: 1700469398
          filename: sample.mp3
          purpose: prompt_audio
        base_resp:
          status_code: 0
          status_msg: success
    FileObject:
      type: object
      properties:
        file_id:
          type: integer
          format: int64
          description: 文件的唯一标识符
        bytes:
          type: integer
          format: int64
          description: 文件大小，以字节为单位
        created_at:
          type: integer
          format: int64
          description: 创建文件时的 Unix 时间戳，以秒为单位
        filename:
          type: string
          description: 文件的名称
        purpose:
          type: string
          description: 文件的使用目的
          default:
            - prompt_audio
    UploadFileBaseResp:
      type: object
      properties:
        status_code:
          type: integer
          description: |-
            状态码及其分别含义如下：
            - 0，请求成功
            - 1002，触发限流，请稍后再试
            - 1004，账号鉴权失败，请检查 API-Key 是否填写正确
            - 1008，账号余额不足
            - 1026，图片描述涉及敏感内容
            - 2013，传入参数异常，请检查入参是否按要求填写
            - 2049，无效的api key

            更多内容可查看错误码查询列表了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 查询可用音色ID

> 使用本接口支持查询不同分类下的音色信息。

该 API 支持查询**当前账号**下可调用的**全部音色 ID**（voice\_id）。

包括系统音色、快速克隆音色、文生音色接口生成的音色、音乐生成接口的人声音色以及伴奏音色。

<Note>
  快速复刻得到的音色为未激活状态，需正式调用一次才可在本接口查询到
</Note>


## OpenAPI

````yaml /api-reference/speech/voice-management/api/openapi.json POST /v1/get_voice
openapi: 3.1.0
info:
  title: MiniMax Voice Management API
  description: MiniMax Voice Management API with support for getting and deleting voices
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/get_voice:
    post:
      tags:
        - Voice
      summary: Get Voice
      operationId: getVoice
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: 请求体的媒介类型，请设置为 `application/json`，确保请求数据的格式为 JSON
          schema:
            type: string
            enum:
              - application/json
            default: application/json
      requestBody:
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/GetVoiceReq'
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/GetVoiceResp'
components:
  schemas:
    GetVoiceReq:
      type: object
      required:
        - voice_type
      properties:
        voice_type:
          type: string
          description: |-
            希望查询音色类型，支持以下取值：

            - `system`: 系统音色
            - `voice_cloning`: 快速复刻的音色，仅在成功用于语音合成后才可查询
            - `voice_generation`: 文生音色接口生成的音色，仅在成功用于语音合成后才可查询
            - `all`: 以上全部
          enum:
            - system
            - voice_cloning
            - voice_generation
            - all
      example:
        voice_type: all
    GetVoiceResp:
      type: object
      properties:
        system_voice:
          type: array
          items:
            $ref: '#/components/schemas/SystemVoiceInfo'
          description: 包含系统预定义的音色。
        voice_cloning:
          type: array
          items:
            $ref: '#/components/schemas/VoiceCloningInfo'
          description: 包含音色快速复刻的音色数据
        voice_generation:
          type: array
          items:
            $ref: '#/components/schemas/VoiceGenerationInfo'
          description: 包含音色生成接口产生的音色数据
        base_resp:
          $ref: '#/components/schemas/BaseResp'
      example:
        system_voice:
          - voice_id: Chinese (Mandarin)_Reliable_Executive
            description:
              - 一位沉稳可靠的中年男性高管声音，标准普通话，传递出值得信赖的感觉。
            voice_name: 沉稳高管
            created_time: '1970-01-01'
          - voice_id: Chinese (Mandarin)_News_Anchor
            description:
              - 一位专业、播音腔的中年女性新闻主播，标准普通话。
            voice_name: 新闻女声
            created_time: '1970-01-01'
        voice_cloning:
          - voice_id: test12345
            description: []
            created_time: '2025-08-20'
          - voice_id: test12346
            description: []
            created_time: '2025-08-21'
        voice_generation:
          - voice_id: ttv-voice-2025082011321125-2uEN0X1S
            description: []
            created_time: '2025-08-20'
          - voice_id: ttv-voice-2025082014225025-ZCQt0U0k
            description: []
            created_time: '2025-08-20'
        base_resp:
          status_code: 0
          status_msg: success
    SystemVoiceInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        voice_name:
          type: string
          description: 音色名称，非调用的音色 ID
        description:
          type: array
          items:
            type: string
          description: 音色描述
    VoiceCloningInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    VoiceGenerationInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    BaseResp:
      type: object
      description: 本次请求的状态码和详情
      properties:
        status_code:
          type: integer
          format: int64
          description: |-
            状态码。

            - `0`: 请求结果正常
            - `2013`: 输入参数信息不正常

            更多内容可查看 [错误码查询列表](/api-reference/errorcode) 了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 查询可用音色ID

> 使用本接口支持查询不同分类下的音色信息。

该 API 支持查询**当前账号**下可调用的**全部音色 ID**（voice\_id）。

包括系统音色、快速克隆音色、文生音色接口生成的音色、音乐生成接口的人声音色以及伴奏音色。

<Note>
  快速复刻得到的音色为未激活状态，需正式调用一次才可在本接口查询到
</Note>


## OpenAPI

````yaml /api-reference/speech/voice-management/api/openapi.json POST /v1/get_voice
openapi: 3.1.0
info:
  title: MiniMax Voice Management API
  description: MiniMax Voice Management API with support for getting and deleting voices
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/get_voice:
    post:
      tags:
        - Voice
      summary: Get Voice
      operationId: getVoice
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: 请求体的媒介类型，请设置为 `application/json`，确保请求数据的格式为 JSON
          schema:
            type: string
            enum:
              - application/json
            default: application/json
      requestBody:
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/GetVoiceReq'
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/GetVoiceResp'
components:
  schemas:
    GetVoiceReq:
      type: object
      required:
        - voice_type
      properties:
        voice_type:
          type: string
          description: |-
            希望查询音色类型，支持以下取值：

            - `system`: 系统音色
            - `voice_cloning`: 快速复刻的音色，仅在成功用于语音合成后才可查询
            - `voice_generation`: 文生音色接口生成的音色，仅在成功用于语音合成后才可查询
            - `all`: 以上全部
          enum:
            - system
            - voice_cloning
            - voice_generation
            - all
      example:
        voice_type: all
    GetVoiceResp:
      type: object
      properties:
        system_voice:
          type: array
          items:
            $ref: '#/components/schemas/SystemVoiceInfo'
          description: 包含系统预定义的音色。
        voice_cloning:
          type: array
          items:
            $ref: '#/components/schemas/VoiceCloningInfo'
          description: 包含音色快速复刻的音色数据
        voice_generation:
          type: array
          items:
            $ref: '#/components/schemas/VoiceGenerationInfo'
          description: 包含音色生成接口产生的音色数据
        base_resp:
          $ref: '#/components/schemas/BaseResp'
      example:
        system_voice:
          - voice_id: Chinese (Mandarin)_Reliable_Executive
            description:
              - 一位沉稳可靠的中年男性高管声音，标准普通话，传递出值得信赖的感觉。
            voice_name: 沉稳高管
            created_time: '1970-01-01'
          - voice_id: Chinese (Mandarin)_News_Anchor
            description:
              - 一位专业、播音腔的中年女性新闻主播，标准普通话。
            voice_name: 新闻女声
            created_time: '1970-01-01'
        voice_cloning:
          - voice_id: test12345
            description: []
            created_time: '2025-08-20'
          - voice_id: test12346
            description: []
            created_time: '2025-08-21'
        voice_generation:
          - voice_id: ttv-voice-2025082011321125-2uEN0X1S
            description: []
            created_time: '2025-08-20'
          - voice_id: ttv-voice-2025082014225025-ZCQt0U0k
            description: []
            created_time: '2025-08-20'
        base_resp:
          status_code: 0
          status_msg: success
    SystemVoiceInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        voice_name:
          type: string
          description: 音色名称，非调用的音色 ID
        description:
          type: array
          items:
            type: string
          description: 音色描述
    VoiceCloningInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    VoiceGenerationInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    BaseResp:
      type: object
      description: 本次请求的状态码和详情
      properties:
        status_code:
          type: integer
          format: int64
          description: |-
            状态码。

            - `0`: 请求结果正常
            - `2013`: 输入参数信息不正常

            更多内容可查看 [错误码查询列表](/api-reference/errorcode) 了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````
> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimaxi.com/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# 查询可用音色ID

> 使用本接口支持查询不同分类下的音色信息。

该 API 支持查询**当前账号**下可调用的**全部音色 ID**（voice\_id）。

包括系统音色、快速克隆音色、文生音色接口生成的音色、音乐生成接口的人声音色以及伴奏音色。

<Note>
  快速复刻得到的音色为未激活状态，需正式调用一次才可在本接口查询到
</Note>


## OpenAPI

````yaml /api-reference/speech/voice-management/api/openapi.json POST /v1/get_voice
openapi: 3.1.0
info:
  title: MiniMax Voice Management API
  description: MiniMax Voice Management API with support for getting and deleting voices
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimaxi.com
security:
  - bearerAuth: []
paths:
  /v1/get_voice:
    post:
      tags:
        - Voice
      summary: Get Voice
      operationId: getVoice
      parameters:
        - name: Content-Type
          in: header
          required: true
          description: 请求体的媒介类型，请设置为 `application/json`，确保请求数据的格式为 JSON
          schema:
            type: string
            enum:
              - application/json
            default: application/json
      requestBody:
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/GetVoiceReq'
        required: true
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/GetVoiceResp'
components:
  schemas:
    GetVoiceReq:
      type: object
      required:
        - voice_type
      properties:
        voice_type:
          type: string
          description: |-
            希望查询音色类型，支持以下取值：

            - `system`: 系统音色
            - `voice_cloning`: 快速复刻的音色，仅在成功用于语音合成后才可查询
            - `voice_generation`: 文生音色接口生成的音色，仅在成功用于语音合成后才可查询
            - `all`: 以上全部
          enum:
            - system
            - voice_cloning
            - voice_generation
            - all
      example:
        voice_type: all
    GetVoiceResp:
      type: object
      properties:
        system_voice:
          type: array
          items:
            $ref: '#/components/schemas/SystemVoiceInfo'
          description: 包含系统预定义的音色。
        voice_cloning:
          type: array
          items:
            $ref: '#/components/schemas/VoiceCloningInfo'
          description: 包含音色快速复刻的音色数据
        voice_generation:
          type: array
          items:
            $ref: '#/components/schemas/VoiceGenerationInfo'
          description: 包含音色生成接口产生的音色数据
        base_resp:
          $ref: '#/components/schemas/BaseResp'
      example:
        system_voice:
          - voice_id: Chinese (Mandarin)_Reliable_Executive
            description:
              - 一位沉稳可靠的中年男性高管声音，标准普通话，传递出值得信赖的感觉。
            voice_name: 沉稳高管
            created_time: '1970-01-01'
          - voice_id: Chinese (Mandarin)_News_Anchor
            description:
              - 一位专业、播音腔的中年女性新闻主播，标准普通话。
            voice_name: 新闻女声
            created_time: '1970-01-01'
        voice_cloning:
          - voice_id: test12345
            description: []
            created_time: '2025-08-20'
          - voice_id: test12346
            description: []
            created_time: '2025-08-21'
        voice_generation:
          - voice_id: ttv-voice-2025082011321125-2uEN0X1S
            description: []
            created_time: '2025-08-20'
          - voice_id: ttv-voice-2025082014225025-ZCQt0U0k
            description: []
            created_time: '2025-08-20'
        base_resp:
          status_code: 0
          status_msg: success
    SystemVoiceInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        voice_name:
          type: string
          description: 音色名称，非调用的音色 ID
        description:
          type: array
          items:
            type: string
          description: 音色描述
    VoiceCloningInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    VoiceGenerationInfo:
      type: object
      properties:
        voice_id:
          type: string
          description: 音色 ID
        description:
          type: array
          items:
            type: string
          description: 生成音色时填写的音色描述
        created_time:
          type: string
          description: 创建时间，格式 yyyy-mm-dd
    BaseResp:
      type: object
      description: 本次请求的状态码和详情
      properties:
        status_code:
          type: integer
          format: int64
          description: |-
            状态码。

            - `0`: 请求结果正常
            - `2013`: 输入参数信息不正常

            更多内容可查看 [错误码查询列表](/api-reference/errorcode) 了解详情
        status_msg:
          type: string
          description: 状态详情
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |-
        `HTTP: Bearer Auth`
         - Security Scheme Type: http
         - HTTP Authorization Scheme: Bearer API_key，用于验证账户信息，可在 [账户管理>接口密钥](https://platform.minimaxi.com/user-center/basic-information/interface-key) 中查看。

````

> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimax.io/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Text-to-Image

> Generate images from a text description with MiniMax-H3-Image. Supports `auto` or custom width and height, and up to 10 images per request.

Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both take the same parameters and limits.

> [!WARNING]
>
> The server waits up to 600 seconds; set the client timeout to at least 600 seconds. This endpoint is not idempotent: once a request is sent, the server finishes generation and charges for successful images even if the client times out or disconnects, and a retry generates and charges again. With the OpenAI SDK, set `max_retries=0` to turn off its default automatic retries.


## OpenAPI

````yaml api-reference/image/generation/api/h3-image-generations.json POST /v1/images/generations
openapi: 3.1.0
info:
  title: MiniMax H3-Image Generations API
  description: MiniMax H3-Image API
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimax.io
security:
  - bearerAuth: []
paths:
  /v1/images/generations:
    post:
      tags:
        - Image
      summary: Text-to-Image
      description: >-
        Generate images from a text description. Synchronous, with optional
        streaming.


        Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both
        take the same parameters and limits.


        The server waits up to 600 seconds; set the client timeout to at least
        600 seconds. This endpoint is not idempotent: once a request is sent,
        the server finishes generation and charges for successful images even if
        the client times out or disconnects, and a retry generates and charges
        again.
      operationId: h3ImageGenerations
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/H3ImageGenerationReq'
      responses:
        '200':
          description: >-
            Returns `application/json` when `stream` is `false` (default). When
            `stream` is `true`, returns `text/event-stream` (SSE); the `data` of
            each event is JSON, defined under the `text/event-stream` response.
            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event details and a full example.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ImagesResponse'
            text/event-stream:
              schema:
                $ref: '#/components/schemas/ImageStreamEvent'
              examples:
                Single image succeeded:
                  summary: Single image succeeded
                  value:
                    type: image_generation.partial_succeeded
                    created: 1792308690
                    model: MiniMax-H3-Image
                    image_index: 1
                    url: https://example.com/h3-image/output-1.jpg
                    size: 2720x1536
                    output_format: jpeg
                    revised_prompt: >-
                      An orange cat curled up asleep on a sunlit windowsill, a
                      blurred city street outside the window, warm tones, film
                      texture
                Single image failed:
                  summary: Single image failed
                  value:
                    type: image_generation.partial_failed
                    created: 1792308691
                    model: MiniMax-H3-Image
                    image_index: 2
                    code: '1027'
                    message: output image failed content safety check
                All done:
                  summary: All done
                  value:
                    type: image_generation.completed
                    created: 1792308695
                    model: MiniMax-H3-Image
                    usage:
                      generated_images: 2
                      total_tokens: 13022
                      input_tokens: 4862
                      output_tokens: 8160
                      input_tokens_details:
                        text_tokens: 4862
                        image_tokens: 0
                      output_tokens_details:
                        image_tokens: 8160
                    request_id: 021792308678142a2c883cf675b9804d
                Request failed:
                  summary: Request failed
                  value:
                    type: error
                    error:
                      type: server_error
                      message: internal error (1000)
                      http_code: '500'
                    usage:
                      generated_images: 0
                      total_tokens: 0
                      input_tokens: 0
                      output_tokens: 0
                      input_tokens_details:
                        text_tokens: 0
                        image_tokens: 0
                      output_tokens_details:
                        image_tokens: 0
                    request_id: 021792308678142a2c883cf675b9804d
        '400':
          $ref: '#/components/responses/Err400'
        '401':
          $ref: '#/components/responses/Err401'
        '402':
          $ref: '#/components/responses/Err402'
          description: >-
            Insufficient balance or plan quota. The error code is in the
            parentheses at the end of `error.message`:


            - `1008`: insufficient balance

            - `2053`: insufficient credit

            - `2067`: usage limit reached and credit auto consumption is off

            - `2068`: the current plan tier does not support this model
        '422':
          $ref: '#/components/responses/Err422'
        '429':
          $ref: '#/components/responses/Err429'
          description: >-
            Rate limited. The error code is in the parentheses at the end of
            `error.message`:


            - `1002`: the images-per-minute (IPM) limit is exceeded; each
            request counts as `n` images

            - `2056`: the M Plan usage limit is reached
        '500':
          $ref: '#/components/responses/Err500'
components:
  schemas:
    H3ImageGenerationReq:
      type: object
      required:
        - model
        - prompt
      properties:
        model:
          type: string
          description: >-
            Model name. Supported values: `MiniMax-H3-Image`,
            `MiniMax-H3-Image-Highspeed`; both take the same parameters and
            limits
          enum:
            - MiniMax-H3-Image
            - MiniMax-H3-Image-Highspeed
        prompt:
          type: string
          maxLength: 32000
          description: >-
            Text description of the image, up to 32000 characters (counted as
            Unicode characters, excluding leading and trailing whitespace); an
            empty or whitespace-only prompt returns 400. With prompt enhancement
            disabled (`disable_prompt_enhanced` is `true`), the model reads only
            about the first 4096 tokens; the rest has no effect.
        disable_prompt_enhanced:
          type: boolean
          default: false
          description: >-
            Whether to disable prompt enhancement, default `false` (enhancement
            on); see `data[].revised_prompt` for the enhanced prompt.


            When `true`, the original `prompt` is used and the request must
            specify the aspect ratio in one of two ways:


            - `size` is `WIDTHxHEIGHT`

            - `size` is omitted or `auto`, and `aspect_ratio` is `X:Y` (`area`
            is optional, default `4K`)


            If `size` is not `WIDTHxHEIGHT` and `aspect_ratio` is omitted or
            `auto`, 400 is returned.
        'n':
          type: integer
          default: 1
          minimum: 1
          maximum: 10
          description: Number of images, range [1, 10], default 1.
        size:
          type: string
          default: auto
          description: >-
            Output image size, default `auto`; see [Output
            Size](/guides/image-generation#output-size). Use one of two forms:


            - `WIDTHxHEIGHT`: set the width and height directly, e.g.
            `2720x1536`; both are positive integers. The area (width × height)
            must be between 655,360 and 20,000,000 pixels and the aspect ratio
            between 1:3 and 3:1, bounds inclusive; otherwise 400 is returned,
            and the size is never scaled or rounded. In this form, do not set
            `aspect_ratio` or `area` (not even to `auto`); otherwise 400 is
            returned

            - `auto` or omitted: width and height are determined by
            `aspect_ratio` (default `auto`) and `area` (default `4K`); either
            can be set on its own
        aspect_ratio:
          type: string
          default: auto
          example: '16:9'
          description: >-
            Output aspect ratio, default `auto`.


            - Cannot be set when `size` is `WIDTHxHEIGHT` (not even as `auto`);
            otherwise 400 is returned

            - Must be `X:Y` when `size` is omitted or `auto` and
            `disable_prompt_enhanced` is `true`; omitting it or passing `auto`
            returns 400


            Values:


            - `auto`: decided by prompt enhancement based on the content

            - `X:Y`: X and Y are integers from 1 to 300 and the ratio is between
            1:3 and 3:1 (bounds inclusive), e.g. `16:9`, `3:4`, `21:9`, `3:1`
        area:
          type: string
          enum:
            - 1K
            - 2K
            - 4K
          default: 4K
          description: >-
            Output area level, default `4K`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            `1K`, `2K` and `4K` target areas of 1024 × 1024, 2048 × 2048 and
            4096 × 4096 pixels. The server calculates width and height from the
            aspect ratio; for example, `2K` with `16:9` outputs 2720 × 1536. See
            `data[].size` for each image's actual width and height.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - jpg
            - webp
          default: jpeg
          description: >-
            Output image format, default `jpeg`. Available values: `png`,
            `jpeg`, `jpg`, `webp`. `jpg` is equivalent to `jpeg`;
            `output_format` in the response is returned as `jpeg`.
        response_format:
          type: string
          enum:
            - url
            - b64_json
          default: url
          description: >-
            Return format, default `url`.


            - `url`: image URL. Download the image and store it yourself; the
            URL is not guaranteed to remain available

            - `b64_json`: Base64-encoded image data, not supported with
            streaming


            Total output area (`n` × width × height) limits for `b64_json`;
            exceeding returns 400 (with `size` = `auto`, each image counts as
            its `area` level, e.g. 4096 × 4096 for `4K`):


            | `output_format` | Total area limit | Example |

            | :--- | :--- | :--- |

            | `png` | 20,000,000 px | 1 image of any size |

            | `jpeg` / `webp` | 80,000,000 px | Up to 4 images at `4K`, or 10 at
            `2K` |
        stream:
          type: boolean
          default: false
          description: >-
            Whether to stream results, default `false`. When enabled, the
            response is `text/event-stream` (SSE), and only `response_format` =
            `url` is supported:


            - One event is pushed as each image finishes:
            `image_generation.partial_succeeded` on success,
            `image_generation.partial_failed` on failure. Events are pushed in
            completion order; use `image_index` to match images

            - `image_generation.completed` is pushed after all images finish,
            with `usage` and `request_id`

            - After the response headers are sent, an `error` event is pushed if
            all images fail or the request fails before generation is submitted

            - Errors before the response headers are sent (invalid parameters,
            authentication, rate limiting, insufficient balance, etc.) are
            returned as regular HTTP errors, the same as non-streaming calls;
            check the HTTP status code before parsing SSE


            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event structures.
        output_compression:
          type: integer
          minimum: 0
          maximum: 100
          default: 95
          description: >-
            Compression quality, range [0, 100], default 95; higher values give
            better quality and larger files. Only applies to `jpeg` / `webp` and
            is ignored for `png`; values outside the range return 400.
      example:
        model: MiniMax-H3-Image
        prompt: >-
          An orange cat lying on a windowsill basking in the sun, warm afternoon
          light, film texture
        size: 2720x1536
        'n': 2
        response_format: url
    ImagesResponse:
      type: object
      properties:
        created:
          type: integer
          description: Time the response was generated, as a Unix timestamp in seconds.
        data:
          type: array
          description: >-
            Images, always `n` items in image order (matching `image_index` in
            streaming events). Successful items contain `url` (or `b64_json`),
            `size` and `revised_prompt`; failed items, including those withheld
            by the content safety check, contain only `error`.


            If at least one image succeeds, the HTTP status is 200, so check
            `data[].error` for every item; if all images fail, a 402, 422 or 500
            error response is returned. Only successful images are charged.
          items:
            $ref: '#/components/schemas/ImageObject'
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: Format of the generated images.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
      example:
        created: 1792308678
        data:
          - url: https://example.com/h3-image/output-0.jpg
            size: 2720x1536
            revised_prompt: >-
              Warm afternoon light streams through a wooden window frame onto
              the sill, where an orange cat lies on its side basking in the sun,
              eyes half-closed, its fur rimmed with golden light, blurred indoor
              plants in the background, film grain, soft warm tones
          - error:
              code: '1027'
              message: output image failed content safety check
        output_format: jpeg
        usage:
          generated_images: 1
          total_tokens: 7254
          input_tokens: 3174
          output_tokens: 4080
          input_tokens_details:
            text_tokens: 3174
            image_tokens: 0
          output_tokens_details:
            image_tokens: 4080
        request_id: 021792308678142a2c883cf675b9804d
    ImageStreamEvent:
      description: >-
        JSON in the `data` field of each SSE event: one of the four events
        below, distinguished by `type`. Each event consists of an `event:` line
        and a `data:` line, and events are separated by a blank line. While
        waiting, a comment line `: keepalive` is sent every 15 seconds and can
        be ignored.
      oneOf:
        - $ref: '#/components/schemas/ImageStreamPartialSucceeded'
        - $ref: '#/components/schemas/ImageStreamPartialFailed'
        - $ref: '#/components/schemas/ImageStreamCompleted'
        - $ref: '#/components/schemas/ImageStreamError'
    ImageObject:
      type: object
      properties:
        url:
          type: string
          description: Image URL, returned when `response_format` is `url`.
        b64_json:
          type: string
          description: >-
            Base64-encoded image data. Returned when `response_format` is
            `b64_json`.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image: the enhanced prompt
            when prompt enhancement is on; the same as `prompt` in the request
            when `disable_prompt_enhanced` is `true`.
        error:
          type: object
          description: Error for this image, returned only when it fails.
          properties:
            code:
              type: string
              description: >-
                Error code for this image. Common values: `1000` generation
                failed, `1001` timed out, `1008` insufficient balance, `1026`
                enhanced prompt failed the content safety check, `1027`
                generated image failed the content safety check. See [Error
                Codes](/api-reference/errorcode) for the full list.
            message:
              type: string
              description: Error detail.
    ImageUsage:
      type: object
      description: >-
        Token usage of this request, counting successful images only; billing is
        based on it. `total_tokens` is the sum of `input_tokens` and
        `output_tokens`.
      properties:
        generated_images:
          type: integer
          description: Number of images generated successfully; may be less than `n`.
        total_tokens:
          type: integer
          description: Total tokens.
        input_tokens:
          type: integer
          description: Input tokens (text and reference images).
        output_tokens:
          type: integer
          description: Output tokens (generated images).
        input_tokens_details:
          type: object
          properties:
            text_tokens:
              type: integer
              description: >-
                Input text tokens, including tokens converted from the prompt
                enhancement cost.
            image_tokens:
              type: integer
              description: Input reference image tokens; 0 for text-to-image.
        output_tokens_details:
          type: object
          properties:
            image_tokens:
              type: integer
              description: Tokens of the output images.
    ImageStreamPartialSucceeded:
      type: object
      title: partial_succeeded
      description: >-
        A single image was generated successfully. Pushed once for each
        successful image, in completion order; use `image_index` to identify the
        image.
      required:
        - type
        - image_index
        - url
      properties:
        type:
          type: string
          enum:
            - image_generation.partial_succeeded
          description: Event type, always `image_generation.partial_succeeded`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        url:
          type: string
          description: Image URL. Download the image and store it yourself.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: 'Image format: `png`, `jpeg`, or `webp`.'
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image: the enhanced prompt
            when prompt enhancement is on; the same as `prompt` in the request
            when `disable_prompt_enhanced` is `true`.
    ImageStreamPartialFailed:
      type: object
      title: partial_failed
      description: >-
        A single image failed to generate or failed the content safety check.
        Other images are not affected and continue to be pushed.
      required:
        - type
        - image_index
        - code
        - message
      properties:
        type:
          type: string
          enum:
            - image_generation.partial_failed
          description: Event type, always `image_generation.partial_failed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        code:
          type: string
          description: >-
            Error code for this image. Common values: `1000` generation failed,
            `1001` timed out, `1008` insufficient balance, `1026` enhanced
            prompt failed the content safety check, `1027` generated image
            failed the content safety check. See [Error
            Codes](/api-reference/errorcode) for the full list.
        message:
          type: string
          description: Error details.
    ImageStreamCompleted:
      type: object
      title: completed
      description: >-
        Pushed when all images are done and at least one succeeded. This is the
        last event in the stream.
      required:
        - type
      properties:
        type:
          type: string
          enum:
            - image_generation.completed
          description: Event type, always `image_generation.completed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    ImageStreamError:
      type: object
      title: error
      description: >-
        Pushed when no image was generated, or when the request fails as a whole
        after the response headers were sent but before generation was
        submitted. The stream ends after this event. Not billed.Does not include
        `created` or `data`; the failure reason of each image is in the
        `partial_failed` events pushed before it.
      required:
        - type
        - error
      properties:
        type:
          type: string
          enum:
            - error
          description: Always `error`.
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
          description: >-
            Error details, the same as the `error` field of the HTTP error
            response of a non-streaming request. When all images fail,
            `http_code` is `422` (all failed the content safety check), `402`
            (all failed due to insufficient balance), or `500` (otherwise).
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: All values are 0.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiError:
      type: object
      description: >-
        Error response. The HTTP status code is the error code.


        If all images fail, `created`, `data` (per-image failure reasons), and
        `usage` are also returned: 422 if all failed the content safety check,
        402 if all failed due to insufficient balance, otherwise 500.
      properties:
        type:
          type: string
          description: Always `error`.
          example: error
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
        created:
          type: integer
          description: Unix timestamp (seconds). Returned only when all images fail.
        data:
          type: array
          description: Per-image failure reasons. Returned only when all images fail.
          items:
            $ref: '#/components/schemas/ImageObject'
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: Returned only when all images fail.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiErrorDetail:
      type: object
      properties:
        type:
          type: string
          description: >-
            Error type: `bad_request_error` (400) / `authorized_error` (401) /
            `insufficient_balance_error` (402) / `unprocessable_entity_error`
            (422) / `rate_limit_error` (429) / `server_error` (500), etc.
        message:
          type: string
          description: >-
            Error detail; the trailing parenthesis holds the internal error code
            (e.g. `... (2013)`). See [Error Codes](/api-reference/errorcode).
        http_code:
          type: string
          description: HTTP status code as a string, e.g. `400`.
  responses:
    Err400:
      description: Invalid parameters
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            invalid_size:
              summary: Invalid parameters
              value:
                type: error
                error:
                  type: bad_request_error
                  message: >-
                    invalid params, size 4096x1024: aspect ratio must be within
                    1:3 and 3:1 (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
            b64_json:
              summary: b64_json constraint not met
              value:
                type: error
                error:
                  type: bad_request_error
                  message: >-
                    invalid params, b64_json total output area (n x width x
                    height) 33554432 exceeds 20000000 for png, use url or
                    jpeg/webp instead (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
    Err401:
      description: Authentication failed
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: authorized_error
              message: >-
                login fail: Please carry the API secret key in the
                'Authorization' field of the request header (1004)
              http_code: '401'
            request_id: 021792308678142a2c883cf675b9804d
    Err402:
      description: Insufficient balance
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: insufficient_balance_error
              message: insufficient balance (1008)
              http_code: '402'
            request_id: 021792308678142a2c883cf675b9804d
    Err422:
      description: >-
        Input contains sensitive content / All images withheld by the content
        safety check
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            input_sensitive:
              summary: Input contains sensitive content
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: 'input content failed safety check: prompt (1026)'
                  http_code: '422'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: All images withheld by the content safety check
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: >-
                    no image generated: all 2 images failed content safety check
                    (1027)
                  http_code: '422'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
    Err429:
      description: Rate limited
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: rate_limit_error
              message: rate limit exceeded(IPM) (1002)
              http_code: '429'
            request_id: 021792308678142a2c883cf675b9804d
    Err500:
      description: Server error
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            server_error:
              summary: Server error
              value:
                type: error
                error:
                  type: server_error
                  message: internal error (1000)
                  http_code: '500'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: No image generated (server error involved)
              value:
                type: error
                error:
                  type: server_error
                  message: 'no image generated: 1 x 1027, 1 x 1000 (1000)'
                  http_code: '500'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1000'
                      message: image generation failed
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      description: >-
        `HTTP: Bearer Auth`

        - Security Scheme Type: http

        - HTTP Authorization Scheme: `Bearer API_key`, used to verify account
        information, can be found in [Account Management>API
        Keys](https://platform.minimax.io/user-center/basic-information/interface-key).

````

> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimax.io/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Image Edit

> Generate new images from 1 to 16 reference images and a text description with MiniMax-H3-Image.

Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both take the same parameters and limits. Image edits always apply prompt enhancement; see `data[].revised_prompt` for the enhanced prompt.

> [!WARNING]
>
> The server waits up to 600 seconds; set the client timeout to at least 600 seconds. This endpoint is not idempotent: once a request is sent, the server finishes generation and charges for successful images even if the client times out or disconnects, and a retry generates and charges again. With the OpenAI SDK, set `max_retries=0` to turn off its default automatic retries.


## OpenAPI

````yaml api-reference/image/generation/api/h3-image-edits.json POST /v1/images/edits
openapi: 3.1.0
info:
  title: MiniMax H3-Image Edits API
  description: MiniMax H3-Image API
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimax.io
security:
  - bearerAuth: []
paths:
  /v1/images/edits:
    post:
      tags:
        - Image
      summary: Image Edit
      description: >-
        Generate images from 1 to 16 reference images and a text description.
        Synchronous, with optional streaming.


        Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both
        take the same parameters and limits. Image edits always apply prompt
        enhancement; see `data[].revised_prompt` for the enhanced prompt.


        The server waits up to 600 seconds; set the client timeout to at least
        600 seconds. This endpoint is not idempotent: once a request is sent,
        the server finishes generation and charges for successful images even if
        the client times out or disconnects, and a retry generates and charges
        again.
      operationId: h3ImageEdits
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/H3ImageEditReq'
          multipart/form-data:
            schema:
              $ref: '#/components/schemas/H3ImageEditMultipartReq'
        description: >-
          Two formats are supported: `application/json`, or
          `multipart/form-data` compatible with the OpenAI SDK `images.edit`.
      responses:
        '200':
          description: >-
            Returns `application/json` when `stream` is `false` (default). When
            `stream` is `true`, returns `text/event-stream` (SSE); the `data` of
            each event is JSON, defined under the `text/event-stream` response.
            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event details and a full example.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ImagesResponse'
            text/event-stream:
              schema:
                $ref: '#/components/schemas/ImageStreamEvent'
              examples:
                Single image succeeded:
                  summary: Single image succeeded
                  value:
                    type: image_edit.partial_succeeded
                    created: 1792308690
                    model: MiniMax-H3-Image
                    image_index: 1
                    url: https://example.com/h3-image/output-1.jpg
                    size: 5440x3072
                    output_format: jpeg
                    revised_prompt: >-
                      Replace the orange cat in image 1 with the Shiba Inu from
                      image 2, sitting on the windowsill looking out, keeping
                      the original lighting and background
                Single image failed:
                  summary: Single image failed
                  value:
                    type: image_edit.partial_failed
                    created: 1792308691
                    model: MiniMax-H3-Image
                    image_index: 2
                    code: '1027'
                    message: output image failed content safety check
                All done:
                  summary: All done
                  value:
                    type: image_edit.completed
                    created: 1792308695
                    model: MiniMax-H3-Image
                    usage:
                      generated_images: 2
                      total_tokens: 80450
                      input_tokens: 47810
                      output_tokens: 32640
                      input_tokens_details:
                        text_tokens: 24186
                        image_tokens: 23624
                      output_tokens_details:
                        image_tokens: 32640
                    request_id: 021792308678142a2c883cf675b9804d
                Request failed:
                  summary: Request failed
                  value:
                    type: error
                    error:
                      type: server_error
                      message: internal error (1000)
                      http_code: '500'
                    usage:
                      generated_images: 0
                      total_tokens: 0
                      input_tokens: 0
                      output_tokens: 0
                      input_tokens_details:
                        text_tokens: 0
                        image_tokens: 0
                      output_tokens_details:
                        image_tokens: 0
                    request_id: 021792308678142a2c883cf675b9804d
        '400':
          $ref: '#/components/responses/Err400'
        '401':
          $ref: '#/components/responses/Err401'
        '402':
          $ref: '#/components/responses/Err402'
          description: >-
            Insufficient balance or plan quota. The error code is in the
            parentheses at the end of `error.message`:


            - `1008`: insufficient balance

            - `2053`: insufficient credit

            - `2067`: usage limit reached and credit auto consumption is off

            - `2068`: the current plan tier does not support this model
        '422':
          $ref: '#/components/responses/Err422'
        '429':
          $ref: '#/components/responses/Err429'
          description: >-
            Rate limited. The error code is in the parentheses at the end of
            `error.message`:


            - `1002`: the images-per-minute (IPM) limit is exceeded; each
            request counts as `n` images

            - `2056`: the M Plan usage limit is reached
        '500':
          $ref: '#/components/responses/Err500'
      x-codeSamples:
        - lang: cURL
          label: cURL (JSON)
          source: |-
            curl --request POST \
              --url https://api.minimax.io/v1/images/edits \
              --header 'Authorization: Bearer <token>' \
              --header 'Content-Type: application/json' \
              --data '{
              "model": "MiniMax-H3-Image",
              "prompt": "Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
              "images": [
                {"image_url": "https://example.com/cat.jpg"},
                {"image_url": "https://example.com/dog.png"}
              ],
              "size": "auto",
              "response_format": "url"
            }'
        - lang: cURL
          label: cURL (multipart)
          source: |-
            curl --request POST \
              --url https://api.minimax.io/v1/images/edits \
              --header 'Authorization: Bearer <token>' \
              --form model=MiniMax-H3-Image \
              --form 'prompt=Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged' \
              --form 'image[]=@cat.jpg' \
              --form 'image[]=@dog.png' \
              --form size=auto \
              --form response_format=url
        - lang: Python
          label: Python (requests)
          source: >-
            import os

            import requests


            url = "https://api.minimax.io/v1/images/edits"

            headers = {"Authorization": f"Bearer
            {os.environ.get('MINIMAX_API_KEY')}"}


            payload = {
                "model": "MiniMax-H3-Image",
                "prompt": "Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
                "images": [
                    {"image_url": "https://example.com/cat.jpg"},
                    {"image_url": "https://example.com/dog.png"},
                ],
                "size": "auto",
                "response_format": "url",
            }


            response = requests.post(url, headers=headers, json=payload,
            timeout=600)

            print(response.json())
        - lang: Python
          label: Python (OpenAI SDK)
          source: |-
            import os
            from openai import OpenAI

            client = OpenAI(
                base_url="https://api.minimax.io/v1",
                api_key=os.environ.get("MINIMAX_API_KEY"),
            )

            # Upload reference images as files; list order is the Picture number
            result = client.images.edit(
                model="MiniMax-H3-Image",
                image=[open("cat.jpg", "rb"), open("dog.png", "rb")],
                prompt="Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
                size="auto",
                response_format="url",
            )

            for i, item in enumerate(result.data):
                print(i, item.url)  # url is None for images that failed
components:
  schemas:
    H3ImageEditReq:
      type: object
      required:
        - model
        - prompt
        - images
      properties:
        model:
          type: string
          description: >-
            Model name. Supported values: `MiniMax-H3-Image`,
            `MiniMax-H3-Image-Highspeed`; both take the same parameters and
            limits
          enum:
            - MiniMax-H3-Image
            - MiniMax-H3-Image-Highspeed
        prompt:
          type: string
          maxLength: 32000
          description: >-
            Text description of the edit, up to 32000 characters (counted as
            Unicode characters, excluding leading and trailing whitespace); an
            empty or whitespace-only prompt returns 400.
        images:
          type: array
          minItems: 1
          maxItems: 16
          description: >-
            Reference images, 1 to 16.


            **Reference image limits** (total request body ≤ 64 MiB;
            Base64-encoded data is about 4/3 of the original file size; if the
            request body would exceed the limit, use public URLs or
            `mm_file://`)


            | Item | Limit |

            | :--- | :--- |

            | Format | JPG, JPEG, PNG, WEBP, HEIC, HEIF |

            | Single file size | ≤ 64 MiB |

            | Width/height range | [128, 8192] px |

            | Aspect ratio (long/short side) | ≤ 4:1 |

            | Count | 1 to 16 |
          items:
            $ref: '#/components/schemas/ImageInput'
        'n':
          type: integer
          default: 1
          minimum: 1
          maximum: 10
          description: Number of images, range [1, 10], default 1.
        size:
          type: string
          default: auto
          description: >-
            Output image size, default `auto`; see [Output
            Size](/guides/image-generation#output-size). Use one of two forms:


            - `WIDTHxHEIGHT`: set the width and height directly, e.g.
            `2720x1536`; both are positive integers. The area (width × height)
            must be between 655,360 and 20,000,000 pixels and the aspect ratio
            between 1:3 and 3:1, bounds inclusive; otherwise 400 is returned,
            and the size is never scaled or rounded. In this form, do not set
            `aspect_ratio` or `area` (not even to `auto`); otherwise 400 is
            returned

            - `auto` or omitted: width and height are determined by
            `aspect_ratio` (default `auto`) and `area` (default `4K`); either
            can be set on its own
        aspect_ratio:
          type: string
          default: auto
          example: '16:9'
          description: >-
            Output aspect ratio, default `auto`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            - `auto`: decided by prompt enhancement based on the reference
            images and content

            - `X:Y`: X and Y are integers from 1 to 300 and the ratio is between
            1:3 and 3:1 (bounds inclusive), e.g. `16:9`, `3:4`, `21:9`, `3:1`
        area:
          type: string
          enum:
            - 1K
            - 2K
            - 4K
          default: 4K
          description: >-
            Output area level, default `4K`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            `1K`, `2K` and `4K` target areas of 1024 × 1024, 2048 × 2048 and
            4096 × 4096 pixels. The server calculates width and height from the
            aspect ratio; for example, `2K` with `16:9` outputs 2720 × 1536. See
            `data[].size` for each image's actual width and height.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - jpg
            - webp
          default: jpeg
          description: >-
            Output image format, default `jpeg`. Available values: `png`,
            `jpeg`, `jpg`, `webp`. `jpg` is equivalent to `jpeg`;
            `output_format` in the response is returned as `jpeg`.
        response_format:
          type: string
          enum:
            - url
            - b64_json
          default: url
          description: >-
            Return format, default `url`.


            - `url`: image URL. Download the image and store it yourself; the
            URL is not guaranteed to remain available

            - `b64_json`: Base64-encoded image data, not supported with
            streaming


            Total output area (`n` × width × height) limits for `b64_json`;
            exceeding returns 400 (with `size` = `auto`, each image counts as
            its `area` level, e.g. 4096 × 4096 for `4K`):


            | `output_format` | Total area limit | Example |

            | :--- | :--- | :--- |

            | `png` | 20,000,000 px | 1 image of any size |

            | `jpeg` / `webp` | 80,000,000 px | Up to 4 images at `4K`, or 10 at
            `2K` |
        stream:
          type: boolean
          default: false
          description: >-
            Whether to stream results, default `false`. When enabled, the
            response is `text/event-stream` (SSE), and only `response_format` =
            `url` is supported:


            - One event is pushed as each image finishes:
            `image_edit.partial_succeeded` on success,
            `image_edit.partial_failed` on failure. Events are pushed in
            completion order; use `image_index` to match images

            - `image_edit.completed` is pushed after all images finish, with
            `usage` and `request_id`

            - After the response headers are sent, an `error` event is pushed if
            all images fail or the request fails before generation is submitted

            - Errors before the response headers are sent (invalid parameters,
            authentication, rate limiting, insufficient balance, etc.) are
            returned as regular HTTP errors, the same as non-streaming calls;
            check the HTTP status code before parsing SSE


            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event structures.
        output_compression:
          type: integer
          minimum: 0
          maximum: 100
          default: 95
          description: >-
            Compression quality, range [0, 100], default 95; higher values give
            better quality and larger files. Only applies to `jpeg` / `webp` and
            is ignored for `png`; values outside the range return 400.
      example:
        model: MiniMax-H3-Image
        prompt: >-
          Replace the cat in image 1 with the Shiba Inu in image 2, keep the
          background unchanged
        images:
          - image_url: https://example.com/cat.jpg
          - image_url: https://example.com/dog.png
        size: auto
        response_format: url
    H3ImageEditMultipartReq:
      type: object
      description: >-
        The `multipart/form-data` format, compatible with the OpenAI SDK
        `images.edit`: upload reference images as files and pass the other
        parameters as form fields, with the same values as the
        `application/json` format.
      required:
        - model
        - prompt
        - image
      properties:
        model:
          type: string
          description: >-
            Model name. Supported values: `MiniMax-H3-Image`,
            `MiniMax-H3-Image-Highspeed`; both take the same parameters and
            limits
          enum:
            - MiniMax-H3-Image
            - MiniMax-H3-Image-Highspeed
        prompt:
          type: string
          maxLength: 32000
          description: >-
            Text description of the edit, up to 32000 characters (counted as
            Unicode characters, excluding leading and trailing whitespace); an
            empty or whitespace-only prompt returns 400.
        image:
          type: array
          minItems: 1
          maxItems: 16
          description: >-
            Reference image files, 1 to 16; upload order is the Picture number.
            Use the field name `image` or `image[]`, one field per file (the
            OpenAI SDK uses `image[]` for multiple images). Format, single file
            size, width/height, and aspect ratio limits are the same as `images`
            in the `application/json` format; total request body ≤ 64 MiB.
            `mask` is not supported and returns 400.
          items:
            type: string
            format: binary
        'n':
          type: integer
          default: 1
          minimum: 1
          maximum: 10
          description: Number of images, range [1, 10], default 1.
        size:
          type: string
          default: auto
          description: >-
            Output image size, default `auto`; see [Output
            Size](/guides/image-generation#output-size). Use one of two forms:


            - `WIDTHxHEIGHT`: set the width and height directly, e.g.
            `2720x1536`; both are positive integers. The area (width × height)
            must be between 655,360 and 20,000,000 pixels and the aspect ratio
            between 1:3 and 3:1, bounds inclusive; otherwise 400 is returned,
            and the size is never scaled or rounded. In this form, do not set
            `aspect_ratio` or `area` (not even to `auto`); otherwise 400 is
            returned

            - `auto` or omitted: width and height are determined by
            `aspect_ratio` (default `auto`) and `area` (default `4K`); either
            can be set on its own
        aspect_ratio:
          type: string
          default: auto
          example: '16:9'
          description: >-
            Output aspect ratio, default `auto`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            - `auto`: decided by prompt enhancement based on the reference
            images and content

            - `X:Y`: X and Y are integers from 1 to 300 and the ratio is between
            1:3 and 3:1 (bounds inclusive), e.g. `16:9`, `3:4`, `21:9`, `3:1`
        area:
          type: string
          enum:
            - 1K
            - 2K
            - 4K
          default: 4K
          description: >-
            Output area level, default `4K`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            `1K`, `2K` and `4K` target areas of 1024 × 1024, 2048 × 2048 and
            4096 × 4096 pixels. The server calculates width and height from the
            aspect ratio; for example, `2K` with `16:9` outputs 2720 × 1536. See
            `data[].size` for each image's actual width and height.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - jpg
            - webp
          default: jpeg
          description: >-
            Output image format, default `jpeg`. Available values: `png`,
            `jpeg`, `jpg`, `webp`. `jpg` is equivalent to `jpeg`;
            `output_format` in the response is returned as `jpeg`.
        response_format:
          type: string
          enum:
            - url
            - b64_json
          default: url
          description: >-
            Return format, default `url`.


            - `url`: image URL. Download the image and store it yourself; the
            URL is not guaranteed to remain available

            - `b64_json`: Base64-encoded image data, not supported with
            streaming


            Total output area (`n` × width × height) limits for `b64_json`;
            exceeding returns 400 (with `size` = `auto`, each image counts as
            its `area` level, e.g. 4096 × 4096 for `4K`):


            | `output_format` | Total area limit | Example |

            | :--- | :--- | :--- |

            | `png` | 20,000,000 px | 1 image of any size |

            | `jpeg` / `webp` | 80,000,000 px | Up to 4 images at `4K`, or 10 at
            `2K` |
        stream:
          type: boolean
          default: false
          description: >-
            Whether to stream results, default `false`. When enabled, the
            response is `text/event-stream` (SSE), and only `response_format` =
            `url` is supported:


            - One event is pushed as each image finishes:
            `image_edit.partial_succeeded` on success,
            `image_edit.partial_failed` on failure. Events are pushed in
            completion order; use `image_index` to match images

            - `image_edit.completed` is pushed after all images finish, with
            `usage` and `request_id`

            - After the response headers are sent, an `error` event is pushed if
            all images fail or the request fails before generation is submitted

            - Errors before the response headers are sent (invalid parameters,
            authentication, rate limiting, insufficient balance, etc.) are
            returned as regular HTTP errors, the same as non-streaming calls;
            check the HTTP status code before parsing SSE


            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event structures.
        output_compression:
          type: integer
          minimum: 0
          maximum: 100
          default: 95
          description: >-
            Compression quality, range [0, 100], default 95; higher values give
            better quality and larger files. Only applies to `jpeg` / `webp` and
            is ignored for `png`; values outside the range return 400.
    ImagesResponse:
      type: object
      properties:
        created:
          type: integer
          description: Time the response was generated, as a Unix timestamp in seconds.
        data:
          type: array
          description: >-
            Images, always `n` items in image order (matching `image_index` in
            streaming events). Successful items contain `url` (or `b64_json`),
            `size` and `revised_prompt`; failed items, including those withheld
            by the content safety check, contain only `error`.


            If at least one image succeeds, the HTTP status is 200, so check
            `data[].error` for every item; if all images fail, a 402, 422 or 500
            error response is returned. Only successful images are charged.
          items:
            $ref: '#/components/schemas/ImageObject'
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: Format of the generated images.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
      example:
        created: 1792308678
        data:
          - url: https://example.com/h3-image/output-0.jpg
            size: 5440x3072
            revised_prompt: >-
              Replace the orange cat lying on the windowsill in image 1 with the
              Shiba Inu from image 2, keeping the dog's coat color and facial
              features, lying down, with the windowsill, lighting and background
              unchanged
        output_format: jpeg
        usage:
          generated_images: 1
          total_tokens: 40225
          input_tokens: 23905
          output_tokens: 16320
          input_tokens_details:
            text_tokens: 12093
            image_tokens: 11812
          output_tokens_details:
            image_tokens: 16320
        request_id: 021792308678142a2c883cf675b9804d
    ImageStreamEvent:
      description: >-
        JSON in the `data` field of each SSE event: one of the four events
        below, distinguished by `type`. Each event consists of an `event:` line
        and a `data:` line, and events are separated by a blank line. While
        waiting, a comment line `: keepalive` is sent every 15 seconds and can
        be ignored.
      oneOf:
        - $ref: '#/components/schemas/ImageStreamPartialSucceeded'
        - $ref: '#/components/schemas/ImageStreamPartialFailed'
        - $ref: '#/components/schemas/ImageStreamCompleted'
        - $ref: '#/components/schemas/ImageStreamError'
    ImageInput:
      type: object
      description: A single reference image.
      required:
        - image_url
      properties:
        image_url:
          type: string
          description: >-
            Image location. Supported: a public URL; `mm_file://{file_id}`
            (reference an uploaded file, obtained by calling [File
            Upload](/api-reference/file-management-upload) with `purpose` set to
            `image_generation_input`); a `data:image/<format>;base64,<Base64>`
            data URI (`<format>` lowercase).
    ImageObject:
      type: object
      properties:
        url:
          type: string
          description: Image URL, returned when `response_format` is `url`.
        b64_json:
          type: string
          description: >-
            Base64-encoded image data. Returned when `response_format` is
            `b64_json`.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image, i.e. the enhanced
            prompt.
        error:
          type: object
          description: Error for this image, returned only when it fails.
          properties:
            code:
              type: string
              description: >-
                Error code for this image. Common values: `1000` generation
                failed, `1001` timed out, `1008` insufficient balance, `1026`
                enhanced prompt failed the content safety check, `1027`
                generated image failed the content safety check. See [Error
                Codes](/api-reference/errorcode) for the full list.
            message:
              type: string
              description: Error detail.
    ImageUsage:
      type: object
      description: >-
        Token usage of this request, counting successful images only; billing is
        based on it. `total_tokens` is the sum of `input_tokens` and
        `output_tokens`.
      properties:
        generated_images:
          type: integer
          description: Number of images generated successfully; may be less than `n`.
        total_tokens:
          type: integer
          description: Total tokens.
        input_tokens:
          type: integer
          description: Input tokens (text and reference images).
        output_tokens:
          type: integer
          description: Output tokens (generated images).
        input_tokens_details:
          type: object
          properties:
            text_tokens:
              type: integer
              description: >-
                Input text tokens, including tokens converted from the prompt
                enhancement cost.
            image_tokens:
              type: integer
              description: Input reference image tokens; 0 for text-to-image.
        output_tokens_details:
          type: object
          properties:
            image_tokens:
              type: integer
              description: Tokens of the output images.
    ImageStreamPartialSucceeded:
      type: object
      title: partial_succeeded
      description: >-
        A single image was generated successfully. Pushed once for each
        successful image, in completion order; use `image_index` to identify the
        image.
      required:
        - type
        - image_index
        - url
      properties:
        type:
          type: string
          enum:
            - image_edit.partial_succeeded
          description: Event type, always `image_edit.partial_succeeded`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        url:
          type: string
          description: Image URL. Download the image and store it yourself.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: 'Image format: `png`, `jpeg`, or `webp`.'
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image, i.e. the enhanced
            prompt.
    ImageStreamPartialFailed:
      type: object
      title: partial_failed
      description: >-
        A single image failed to generate or failed the content safety check.
        Other images are not affected and continue to be pushed.
      required:
        - type
        - image_index
        - code
        - message
      properties:
        type:
          type: string
          enum:
            - image_edit.partial_failed
          description: Event type, always `image_edit.partial_failed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        code:
          type: string
          description: >-
            Error code for this image. Common values: `1000` generation failed,
            `1001` timed out, `1008` insufficient balance, `1026` enhanced
            prompt failed the content safety check, `1027` generated image
            failed the content safety check. See [Error
            Codes](/api-reference/errorcode) for the full list.
        message:
          type: string
          description: Error details.
    ImageStreamCompleted:
      type: object
      title: completed
      description: >-
        Pushed when all images are done and at least one succeeded. This is the
        last event in the stream.
      required:
        - type
      properties:
        type:
          type: string
          enum:
            - image_edit.completed
          description: Event type, always `image_edit.completed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    ImageStreamError:
      type: object
      title: error
      description: >-
        Pushed when no image was generated, or when the request fails as a whole
        after the response headers were sent but before generation was
        submitted. The stream ends after this event. Not billed.Does not include
        `created` or `data`; the failure reason of each image is in the
        `partial_failed` events pushed before it.
      required:
        - type
        - error
      properties:
        type:
          type: string
          enum:
            - error
          description: Always `error`.
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
          description: >-
            Error details, the same as the `error` field of the HTTP error
            response of a non-streaming request. When all images fail,
            `http_code` is `422` (all failed the content safety check), `402`
            (all failed due to insufficient balance), or `500` (otherwise).
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: All values are 0.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiError:
      type: object
      description: >-
        Error response. The HTTP status code is the error code.


        If all images fail, `created`, `data` (per-image failure reasons), and
        `usage` are also returned: 422 if all failed the content safety check,
        402 if all failed due to insufficient balance, otherwise 500.
      properties:
        type:
          type: string
          description: Always `error`.
          example: error
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
        created:
          type: integer
          description: Unix timestamp (seconds). Returned only when all images fail.
        data:
          type: array
          description: Per-image failure reasons. Returned only when all images fail.
          items:
            $ref: '#/components/schemas/ImageObject'
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: Returned only when all images fail.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiErrorDetail:
      type: object
      properties:
        type:
          type: string
          description: >-
            Error type: `bad_request_error` (400) / `authorized_error` (401) /
            `insufficient_balance_error` (402) / `unprocessable_entity_error`
            (422) / `rate_limit_error` (429) / `server_error` (500), etc.
        message:
          type: string
          description: >-
            Error detail; the trailing parenthesis holds the internal error code
            (e.g. `... (2013)`). See [Error Codes](/api-reference/errorcode).
        http_code:
          type: string
          description: HTTP status code as a string, e.g. `400`.
  responses:
    Err400:
      description: Invalid parameters
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            invalid_size:
              summary: Invalid parameters
              value:
                type: error
                error:
                  type: bad_request_error
                  message: invalid params, images must contain at most 16 items (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
            b64_json:
              summary: b64_json constraint not met
              value:
                type: error
                error:
                  type: bad_request_error
                  message: >-
                    invalid params, b64_json total output area (n x width x
                    height) 33554432 exceeds 20000000 for png, use url or
                    jpeg/webp instead (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
    Err401:
      description: Authentication failed
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: authorized_error
              message: >-
                login fail: Please carry the API secret key in the
                'Authorization' field of the request header (1004)
              http_code: '401'
            request_id: 021792308678142a2c883cf675b9804d
    Err402:
      description: Insufficient balance
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: insufficient_balance_error
              message: insufficient balance (1008)
              http_code: '402'
            request_id: 021792308678142a2c883cf675b9804d
    Err422:
      description: >-
        Input contains sensitive content / All images withheld by the content
        safety check
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            input_sensitive:
              summary: Input contains sensitive content
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: 'input content failed safety check: prompt (1026)'
                  http_code: '422'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: All images withheld by the content safety check
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: >-
                    no image generated: all 2 images failed content safety check
                    (1027)
                  http_code: '422'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
    Err429:
      description: Rate limited
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: rate_limit_error
              message: rate limit exceeded(IPM) (1002)
              http_code: '429'
            request_id: 021792308678142a2c883cf675b9804d
    Err500:
      description: Server error
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            server_error:
              summary: Server error
              value:
                type: error
                error:
                  type: server_error
                  message: internal error (1000)
                  http_code: '500'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: No image generated (server error involved)
              value:
                type: error
                error:
                  type: server_error
                  message: 'no image generated: 1 x 1027, 1 x 1000 (1000)'
                  http_code: '500'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1000'
                      message: image generation failed
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      description: >-
        `HTTP: Bearer Auth`

        - Security Scheme Type: http

        - HTTP Authorization Scheme: `Bearer API_key`, used to verify account
        information, can be found in [Account Management>API
        Keys](https://platform.minimax.io/user-center/basic-information/interface-key).

````

> ## Documentation Index
> Fetch the complete documentation index at: https://platform.minimax.io/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Image Edit

> Generate new images from 1 to 16 reference images and a text description with MiniMax-H3-Image.

Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both take the same parameters and limits. Image edits always apply prompt enhancement; see `data[].revised_prompt` for the enhanced prompt.

> [!WARNING]
>
> The server waits up to 600 seconds; set the client timeout to at least 600 seconds. This endpoint is not idempotent: once a request is sent, the server finishes generation and charges for successful images even if the client times out or disconnects, and a retry generates and charges again. With the OpenAI SDK, set `max_retries=0` to turn off its default automatic retries.


## OpenAPI

````yaml api-reference/image/generation/api/h3-image-edits.json POST /v1/images/edits
openapi: 3.1.0
info:
  title: MiniMax H3-Image Edits API
  description: MiniMax H3-Image API
  license:
    name: MIT
  version: 1.0.0
servers:
  - url: https://api.minimax.io
security:
  - bearerAuth: []
paths:
  /v1/images/edits:
    post:
      tags:
        - Image
      summary: Image Edit
      description: >-
        Generate images from 1 to 16 reference images and a text description.
        Synchronous, with optional streaming.


        Supported models: `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`; both
        take the same parameters and limits. Image edits always apply prompt
        enhancement; see `data[].revised_prompt` for the enhanced prompt.


        The server waits up to 600 seconds; set the client timeout to at least
        600 seconds. This endpoint is not idempotent: once a request is sent,
        the server finishes generation and charges for successful images even if
        the client times out or disconnects, and a retry generates and charges
        again.
      operationId: h3ImageEdits
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/H3ImageEditReq'
          multipart/form-data:
            schema:
              $ref: '#/components/schemas/H3ImageEditMultipartReq'
        description: >-
          Two formats are supported: `application/json`, or
          `multipart/form-data` compatible with the OpenAI SDK `images.edit`.
      responses:
        '200':
          description: >-
            Returns `application/json` when `stream` is `false` (default). When
            `stream` is `true`, returns `text/event-stream` (SSE); the `data` of
            each event is JSON, defined under the `text/event-stream` response.
            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event details and a full example.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ImagesResponse'
            text/event-stream:
              schema:
                $ref: '#/components/schemas/ImageStreamEvent'
              examples:
                Single image succeeded:
                  summary: Single image succeeded
                  value:
                    type: image_edit.partial_succeeded
                    created: 1792308690
                    model: MiniMax-H3-Image
                    image_index: 1
                    url: https://example.com/h3-image/output-1.jpg
                    size: 5440x3072
                    output_format: jpeg
                    revised_prompt: >-
                      Replace the orange cat in image 1 with the Shiba Inu from
                      image 2, sitting on the windowsill looking out, keeping
                      the original lighting and background
                Single image failed:
                  summary: Single image failed
                  value:
                    type: image_edit.partial_failed
                    created: 1792308691
                    model: MiniMax-H3-Image
                    image_index: 2
                    code: '1027'
                    message: output image failed content safety check
                All done:
                  summary: All done
                  value:
                    type: image_edit.completed
                    created: 1792308695
                    model: MiniMax-H3-Image
                    usage:
                      generated_images: 2
                      total_tokens: 80450
                      input_tokens: 47810
                      output_tokens: 32640
                      input_tokens_details:
                        text_tokens: 24186
                        image_tokens: 23624
                      output_tokens_details:
                        image_tokens: 32640
                    request_id: 021792308678142a2c883cf675b9804d
                Request failed:
                  summary: Request failed
                  value:
                    type: error
                    error:
                      type: server_error
                      message: internal error (1000)
                      http_code: '500'
                    usage:
                      generated_images: 0
                      total_tokens: 0
                      input_tokens: 0
                      output_tokens: 0
                      input_tokens_details:
                        text_tokens: 0
                        image_tokens: 0
                      output_tokens_details:
                        image_tokens: 0
                    request_id: 021792308678142a2c883cf675b9804d
        '400':
          $ref: '#/components/responses/Err400'
        '401':
          $ref: '#/components/responses/Err401'
        '402':
          $ref: '#/components/responses/Err402'
          description: >-
            Insufficient balance or plan quota. The error code is in the
            parentheses at the end of `error.message`:


            - `1008`: insufficient balance

            - `2053`: insufficient credit

            - `2067`: usage limit reached and credit auto consumption is off

            - `2068`: the current plan tier does not support this model
        '422':
          $ref: '#/components/responses/Err422'
        '429':
          $ref: '#/components/responses/Err429'
          description: >-
            Rate limited. The error code is in the parentheses at the end of
            `error.message`:


            - `1002`: the images-per-minute (IPM) limit is exceeded; each
            request counts as `n` images

            - `2056`: the M Plan usage limit is reached
        '500':
          $ref: '#/components/responses/Err500'
      x-codeSamples:
        - lang: cURL
          label: cURL (JSON)
          source: |-
            curl --request POST \
              --url https://api.minimax.io/v1/images/edits \
              --header 'Authorization: Bearer <token>' \
              --header 'Content-Type: application/json' \
              --data '{
              "model": "MiniMax-H3-Image",
              "prompt": "Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
              "images": [
                {"image_url": "https://example.com/cat.jpg"},
                {"image_url": "https://example.com/dog.png"}
              ],
              "size": "auto",
              "response_format": "url"
            }'
        - lang: cURL
          label: cURL (multipart)
          source: |-
            curl --request POST \
              --url https://api.minimax.io/v1/images/edits \
              --header 'Authorization: Bearer <token>' \
              --form model=MiniMax-H3-Image \
              --form 'prompt=Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged' \
              --form 'image[]=@cat.jpg' \
              --form 'image[]=@dog.png' \
              --form size=auto \
              --form response_format=url
        - lang: Python
          label: Python (requests)
          source: >-
            import os

            import requests


            url = "https://api.minimax.io/v1/images/edits"

            headers = {"Authorization": f"Bearer
            {os.environ.get('MINIMAX_API_KEY')}"}


            payload = {
                "model": "MiniMax-H3-Image",
                "prompt": "Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
                "images": [
                    {"image_url": "https://example.com/cat.jpg"},
                    {"image_url": "https://example.com/dog.png"},
                ],
                "size": "auto",
                "response_format": "url",
            }


            response = requests.post(url, headers=headers, json=payload,
            timeout=600)

            print(response.json())
        - lang: Python
          label: Python (OpenAI SDK)
          source: |-
            import os
            from openai import OpenAI

            client = OpenAI(
                base_url="https://api.minimax.io/v1",
                api_key=os.environ.get("MINIMAX_API_KEY"),
            )

            # Upload reference images as files; list order is the Picture number
            result = client.images.edit(
                model="MiniMax-H3-Image",
                image=[open("cat.jpg", "rb"), open("dog.png", "rb")],
                prompt="Replace the cat in image 1 with the Shiba Inu in image 2, keep the background unchanged",
                size="auto",
                response_format="url",
            )

            for i, item in enumerate(result.data):
                print(i, item.url)  # url is None for images that failed
components:
  schemas:
    H3ImageEditReq:
      type: object
      required:
        - model
        - prompt
        - images
      properties:
        model:
          type: string
          description: >-
            Model name. Supported values: `MiniMax-H3-Image`,
            `MiniMax-H3-Image-Highspeed`; both take the same parameters and
            limits
          enum:
            - MiniMax-H3-Image
            - MiniMax-H3-Image-Highspeed
        prompt:
          type: string
          maxLength: 32000
          description: >-
            Text description of the edit, up to 32000 characters (counted as
            Unicode characters, excluding leading and trailing whitespace); an
            empty or whitespace-only prompt returns 400.
        images:
          type: array
          minItems: 1
          maxItems: 16
          description: >-
            Reference images, 1 to 16.


            **Reference image limits** (total request body ≤ 64 MiB;
            Base64-encoded data is about 4/3 of the original file size; if the
            request body would exceed the limit, use public URLs or
            `mm_file://`)


            | Item | Limit |

            | :--- | :--- |

            | Format | JPG, JPEG, PNG, WEBP, HEIC, HEIF |

            | Single file size | ≤ 64 MiB |

            | Width/height range | [128, 8192] px |

            | Aspect ratio (long/short side) | ≤ 4:1 |

            | Count | 1 to 16 |
          items:
            $ref: '#/components/schemas/ImageInput'
        'n':
          type: integer
          default: 1
          minimum: 1
          maximum: 10
          description: Number of images, range [1, 10], default 1.
        size:
          type: string
          default: auto
          description: >-
            Output image size, default `auto`; see [Output
            Size](/guides/image-generation#output-size). Use one of two forms:


            - `WIDTHxHEIGHT`: set the width and height directly, e.g.
            `2720x1536`; both are positive integers. The area (width × height)
            must be between 655,360 and 20,000,000 pixels and the aspect ratio
            between 1:3 and 3:1, bounds inclusive; otherwise 400 is returned,
            and the size is never scaled or rounded. In this form, do not set
            `aspect_ratio` or `area` (not even to `auto`); otherwise 400 is
            returned

            - `auto` or omitted: width and height are determined by
            `aspect_ratio` (default `auto`) and `area` (default `4K`); either
            can be set on its own
        aspect_ratio:
          type: string
          default: auto
          example: '16:9'
          description: >-
            Output aspect ratio, default `auto`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            - `auto`: decided by prompt enhancement based on the reference
            images and content

            - `X:Y`: X and Y are integers from 1 to 300 and the ratio is between
            1:3 and 3:1 (bounds inclusive), e.g. `16:9`, `3:4`, `21:9`, `3:1`
        area:
          type: string
          enum:
            - 1K
            - 2K
            - 4K
          default: 4K
          description: >-
            Output area level, default `4K`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            `1K`, `2K` and `4K` target areas of 1024 × 1024, 2048 × 2048 and
            4096 × 4096 pixels. The server calculates width and height from the
            aspect ratio; for example, `2K` with `16:9` outputs 2720 × 1536. See
            `data[].size` for each image's actual width and height.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - jpg
            - webp
          default: jpeg
          description: >-
            Output image format, default `jpeg`. Available values: `png`,
            `jpeg`, `jpg`, `webp`. `jpg` is equivalent to `jpeg`;
            `output_format` in the response is returned as `jpeg`.
        response_format:
          type: string
          enum:
            - url
            - b64_json
          default: url
          description: >-
            Return format, default `url`.


            - `url`: image URL. Download the image and store it yourself; the
            URL is not guaranteed to remain available

            - `b64_json`: Base64-encoded image data, not supported with
            streaming


            Total output area (`n` × width × height) limits for `b64_json`;
            exceeding returns 400 (with `size` = `auto`, each image counts as
            its `area` level, e.g. 4096 × 4096 for `4K`):


            | `output_format` | Total area limit | Example |

            | :--- | :--- | :--- |

            | `png` | 20,000,000 px | 1 image of any size |

            | `jpeg` / `webp` | 80,000,000 px | Up to 4 images at `4K`, or 10 at
            `2K` |
        stream:
          type: boolean
          default: false
          description: >-
            Whether to stream results, default `false`. When enabled, the
            response is `text/event-stream` (SSE), and only `response_format` =
            `url` is supported:


            - One event is pushed as each image finishes:
            `image_edit.partial_succeeded` on success,
            `image_edit.partial_failed` on failure. Events are pushed in
            completion order; use `image_index` to match images

            - `image_edit.completed` is pushed after all images finish, with
            `usage` and `request_id`

            - After the response headers are sent, an `error` event is pushed if
            all images fail or the request fails before generation is submitted

            - Errors before the response headers are sent (invalid parameters,
            authentication, rate limiting, insufficient balance, etc.) are
            returned as regular HTTP errors, the same as non-streaming calls;
            check the HTTP status code before parsing SSE


            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event structures.
        output_compression:
          type: integer
          minimum: 0
          maximum: 100
          default: 95
          description: >-
            Compression quality, range [0, 100], default 95; higher values give
            better quality and larger files. Only applies to `jpeg` / `webp` and
            is ignored for `png`; values outside the range return 400.
      example:
        model: MiniMax-H3-Image
        prompt: >-
          Replace the cat in image 1 with the Shiba Inu in image 2, keep the
          background unchanged
        images:
          - image_url: https://example.com/cat.jpg
          - image_url: https://example.com/dog.png
        size: auto
        response_format: url
    H3ImageEditMultipartReq:
      type: object
      description: >-
        The `multipart/form-data` format, compatible with the OpenAI SDK
        `images.edit`: upload reference images as files and pass the other
        parameters as form fields, with the same values as the
        `application/json` format.
      required:
        - model
        - prompt
        - image
      properties:
        model:
          type: string
          description: >-
            Model name. Supported values: `MiniMax-H3-Image`,
            `MiniMax-H3-Image-Highspeed`; both take the same parameters and
            limits
          enum:
            - MiniMax-H3-Image
            - MiniMax-H3-Image-Highspeed
        prompt:
          type: string
          maxLength: 32000
          description: >-
            Text description of the edit, up to 32000 characters (counted as
            Unicode characters, excluding leading and trailing whitespace); an
            empty or whitespace-only prompt returns 400.
        image:
          type: array
          minItems: 1
          maxItems: 16
          description: >-
            Reference image files, 1 to 16; upload order is the Picture number.
            Use the field name `image` or `image[]`, one field per file (the
            OpenAI SDK uses `image[]` for multiple images). Format, single file
            size, width/height, and aspect ratio limits are the same as `images`
            in the `application/json` format; total request body ≤ 64 MiB.
            `mask` is not supported and returns 400.
          items:
            type: string
            format: binary
        'n':
          type: integer
          default: 1
          minimum: 1
          maximum: 10
          description: Number of images, range [1, 10], default 1.
        size:
          type: string
          default: auto
          description: >-
            Output image size, default `auto`; see [Output
            Size](/guides/image-generation#output-size). Use one of two forms:


            - `WIDTHxHEIGHT`: set the width and height directly, e.g.
            `2720x1536`; both are positive integers. The area (width × height)
            must be between 655,360 and 20,000,000 pixels and the aspect ratio
            between 1:3 and 3:1, bounds inclusive; otherwise 400 is returned,
            and the size is never scaled or rounded. In this form, do not set
            `aspect_ratio` or `area` (not even to `auto`); otherwise 400 is
            returned

            - `auto` or omitted: width and height are determined by
            `aspect_ratio` (default `auto`) and `area` (default `4K`); either
            can be set on its own
        aspect_ratio:
          type: string
          default: auto
          example: '16:9'
          description: >-
            Output aspect ratio, default `auto`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            - `auto`: decided by prompt enhancement based on the reference
            images and content

            - `X:Y`: X and Y are integers from 1 to 300 and the ratio is between
            1:3 and 3:1 (bounds inclusive), e.g. `16:9`, `3:4`, `21:9`, `3:1`
        area:
          type: string
          enum:
            - 1K
            - 2K
            - 4K
          default: 4K
          description: >-
            Output area level, default `4K`. Can only be set when `size` is
            omitted or `auto`; setting it while `size` is `WIDTHxHEIGHT` returns
            400.


            `1K`, `2K` and `4K` target areas of 1024 × 1024, 2048 × 2048 and
            4096 × 4096 pixels. The server calculates width and height from the
            aspect ratio; for example, `2K` with `16:9` outputs 2720 × 1536. See
            `data[].size` for each image's actual width and height.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - jpg
            - webp
          default: jpeg
          description: >-
            Output image format, default `jpeg`. Available values: `png`,
            `jpeg`, `jpg`, `webp`. `jpg` is equivalent to `jpeg`;
            `output_format` in the response is returned as `jpeg`.
        response_format:
          type: string
          enum:
            - url
            - b64_json
          default: url
          description: >-
            Return format, default `url`.


            - `url`: image URL. Download the image and store it yourself; the
            URL is not guaranteed to remain available

            - `b64_json`: Base64-encoded image data, not supported with
            streaming


            Total output area (`n` × width × height) limits for `b64_json`;
            exceeding returns 400 (with `size` = `auto`, each image counts as
            its `area` level, e.g. 4096 × 4096 for `4K`):


            | `output_format` | Total area limit | Example |

            | :--- | :--- | :--- |

            | `png` | 20,000,000 px | 1 image of any size |

            | `jpeg` / `webp` | 80,000,000 px | Up to 4 images at `4K`, or 10 at
            `2K` |
        stream:
          type: boolean
          default: false
          description: >-
            Whether to stream results, default `false`. When enabled, the
            response is `text/event-stream` (SSE), and only `response_format` =
            `url` is supported:


            - One event is pushed as each image finishes:
            `image_edit.partial_succeeded` on success,
            `image_edit.partial_failed` on failure. Events are pushed in
            completion order; use `image_index` to match images

            - `image_edit.completed` is pushed after all images finish, with
            `usage` and `request_id`

            - After the response headers are sent, an `error` event is pushed if
            all images fail or the request fails before generation is submitted

            - Errors before the response headers are sent (invalid parameters,
            authentication, rate limiting, insufficient balance, etc.) are
            returned as regular HTTP errors, the same as non-streaming calls;
            check the HTTP status code before parsing SSE


            See [Streaming Events](/api-reference/image-generation-h3-streaming)
            for event structures.
        output_compression:
          type: integer
          minimum: 0
          maximum: 100
          default: 95
          description: >-
            Compression quality, range [0, 100], default 95; higher values give
            better quality and larger files. Only applies to `jpeg` / `webp` and
            is ignored for `png`; values outside the range return 400.
    ImagesResponse:
      type: object
      properties:
        created:
          type: integer
          description: Time the response was generated, as a Unix timestamp in seconds.
        data:
          type: array
          description: >-
            Images, always `n` items in image order (matching `image_index` in
            streaming events). Successful items contain `url` (or `b64_json`),
            `size` and `revised_prompt`; failed items, including those withheld
            by the content safety check, contain only `error`.


            If at least one image succeeds, the HTTP status is 200, so check
            `data[].error` for every item; if all images fail, a 402, 422 or 500
            error response is returned. Only successful images are charged.
          items:
            $ref: '#/components/schemas/ImageObject'
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: Format of the generated images.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
      example:
        created: 1792308678
        data:
          - url: https://example.com/h3-image/output-0.jpg
            size: 5440x3072
            revised_prompt: >-
              Replace the orange cat lying on the windowsill in image 1 with the
              Shiba Inu from image 2, keeping the dog's coat color and facial
              features, lying down, with the windowsill, lighting and background
              unchanged
        output_format: jpeg
        usage:
          generated_images: 1
          total_tokens: 40225
          input_tokens: 23905
          output_tokens: 16320
          input_tokens_details:
            text_tokens: 12093
            image_tokens: 11812
          output_tokens_details:
            image_tokens: 16320
        request_id: 021792308678142a2c883cf675b9804d
    ImageStreamEvent:
      description: >-
        JSON in the `data` field of each SSE event: one of the four events
        below, distinguished by `type`. Each event consists of an `event:` line
        and a `data:` line, and events are separated by a blank line. While
        waiting, a comment line `: keepalive` is sent every 15 seconds and can
        be ignored.
      oneOf:
        - $ref: '#/components/schemas/ImageStreamPartialSucceeded'
        - $ref: '#/components/schemas/ImageStreamPartialFailed'
        - $ref: '#/components/schemas/ImageStreamCompleted'
        - $ref: '#/components/schemas/ImageStreamError'
    ImageInput:
      type: object
      description: A single reference image.
      required:
        - image_url
      properties:
        image_url:
          type: string
          description: >-
            Image location. Supported: a public URL; `mm_file://{file_id}`
            (reference an uploaded file, obtained by calling [File
            Upload](/api-reference/file-management-upload) with `purpose` set to
            `image_generation_input`); a `data:image/<format>;base64,<Base64>`
            data URI (`<format>` lowercase).
    ImageObject:
      type: object
      properties:
        url:
          type: string
          description: Image URL, returned when `response_format` is `url`.
        b64_json:
          type: string
          description: >-
            Base64-encoded image data. Returned when `response_format` is
            `b64_json`.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image, i.e. the enhanced
            prompt.
        error:
          type: object
          description: Error for this image, returned only when it fails.
          properties:
            code:
              type: string
              description: >-
                Error code for this image. Common values: `1000` generation
                failed, `1001` timed out, `1008` insufficient balance, `1026`
                enhanced prompt failed the content safety check, `1027`
                generated image failed the content safety check. See [Error
                Codes](/api-reference/errorcode) for the full list.
            message:
              type: string
              description: Error detail.
    ImageUsage:
      type: object
      description: >-
        Token usage of this request, counting successful images only; billing is
        based on it. `total_tokens` is the sum of `input_tokens` and
        `output_tokens`.
      properties:
        generated_images:
          type: integer
          description: Number of images generated successfully; may be less than `n`.
        total_tokens:
          type: integer
          description: Total tokens.
        input_tokens:
          type: integer
          description: Input tokens (text and reference images).
        output_tokens:
          type: integer
          description: Output tokens (generated images).
        input_tokens_details:
          type: object
          properties:
            text_tokens:
              type: integer
              description: >-
                Input text tokens, including tokens converted from the prompt
                enhancement cost.
            image_tokens:
              type: integer
              description: Input reference image tokens; 0 for text-to-image.
        output_tokens_details:
          type: object
          properties:
            image_tokens:
              type: integer
              description: Tokens of the output images.
    ImageStreamPartialSucceeded:
      type: object
      title: partial_succeeded
      description: >-
        A single image was generated successfully. Pushed once for each
        successful image, in completion order; use `image_index` to identify the
        image.
      required:
        - type
        - image_index
        - url
      properties:
        type:
          type: string
          enum:
            - image_edit.partial_succeeded
          description: Event type, always `image_edit.partial_succeeded`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        url:
          type: string
          description: Image URL. Download the image and store it yourself.
        size:
          type: string
          description: Actual image size, formatted as `WIDTHxHEIGHT`.
        output_format:
          type: string
          enum:
            - png
            - jpeg
            - webp
          description: 'Image format: `png`, `jpeg`, or `webp`.'
        revised_prompt:
          type: string
          description: >-
            The prompt actually used to generate this image, i.e. the enhanced
            prompt.
    ImageStreamPartialFailed:
      type: object
      title: partial_failed
      description: >-
        A single image failed to generate or failed the content safety check.
        Other images are not affected and continue to be pushed.
      required:
        - type
        - image_index
        - code
        - message
      properties:
        type:
          type: string
          enum:
            - image_edit.partial_failed
          description: Event type, always `image_edit.partial_failed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        image_index:
          type: integer
          description: >-
            Image index, starting from 0, range [0, n-1]; matches the position
            in `data` of the non-streaming response.
        code:
          type: string
          description: >-
            Error code for this image. Common values: `1000` generation failed,
            `1001` timed out, `1008` insufficient balance, `1026` enhanced
            prompt failed the content safety check, `1027` generated image
            failed the content safety check. See [Error
            Codes](/api-reference/errorcode) for the full list.
        message:
          type: string
          description: Error details.
    ImageStreamCompleted:
      type: object
      title: completed
      description: >-
        Pushed when all images are done and at least one succeeded. This is the
        last event in the stream.
      required:
        - type
      properties:
        type:
          type: string
          enum:
            - image_edit.completed
          description: Event type, always `image_edit.completed`.
        created:
          type: integer
          description: Unix timestamp (seconds) when the event was produced.
        model:
          type: string
          description: Model name.
        usage:
          $ref: '#/components/schemas/ImageUsage'
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    ImageStreamError:
      type: object
      title: error
      description: >-
        Pushed when no image was generated, or when the request fails as a whole
        after the response headers were sent but before generation was
        submitted. The stream ends after this event. Not billed.Does not include
        `created` or `data`; the failure reason of each image is in the
        `partial_failed` events pushed before it.
      required:
        - type
        - error
      properties:
        type:
          type: string
          enum:
            - error
          description: Always `error`.
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
          description: >-
            Error details, the same as the `error` field of the HTTP error
            response of a non-streaming request. When all images fail,
            `http_code` is `422` (all failed the content safety check), `402`
            (all failed due to insufficient balance), or `500` (otherwise).
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: All values are 0.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiError:
      type: object
      description: >-
        Error response. The HTTP status code is the error code.


        If all images fail, `created`, `data` (per-image failure reasons), and
        `usage` are also returned: 422 if all failed the content safety check,
        402 if all failed due to insufficient balance, otherwise 500.
      properties:
        type:
          type: string
          description: Always `error`.
          example: error
        error:
          $ref: '#/components/schemas/OaiErrorDetail'
        created:
          type: integer
          description: Unix timestamp (seconds). Returned only when all images fail.
        data:
          type: array
          description: Per-image failure reasons. Returned only when all images fail.
          items:
            $ref: '#/components/schemas/ImageObject'
        usage:
          $ref: '#/components/schemas/ImageUsage'
          description: Returned only when all images fail.
        request_id:
          type: string
          description: Request ID (the trace ID). Provide it when reporting an issue.
    OaiErrorDetail:
      type: object
      properties:
        type:
          type: string
          description: >-
            Error type: `bad_request_error` (400) / `authorized_error` (401) /
            `insufficient_balance_error` (402) / `unprocessable_entity_error`
            (422) / `rate_limit_error` (429) / `server_error` (500), etc.
        message:
          type: string
          description: >-
            Error detail; the trailing parenthesis holds the internal error code
            (e.g. `... (2013)`). See [Error Codes](/api-reference/errorcode).
        http_code:
          type: string
          description: HTTP status code as a string, e.g. `400`.
  responses:
    Err400:
      description: Invalid parameters
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            invalid_size:
              summary: Invalid parameters
              value:
                type: error
                error:
                  type: bad_request_error
                  message: invalid params, images must contain at most 16 items (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
            b64_json:
              summary: b64_json constraint not met
              value:
                type: error
                error:
                  type: bad_request_error
                  message: >-
                    invalid params, b64_json total output area (n x width x
                    height) 33554432 exceeds 20000000 for png, use url or
                    jpeg/webp instead (2013)
                  http_code: '400'
                request_id: 021792308678142a2c883cf675b9804d
    Err401:
      description: Authentication failed
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: authorized_error
              message: >-
                login fail: Please carry the API secret key in the
                'Authorization' field of the request header (1004)
              http_code: '401'
            request_id: 021792308678142a2c883cf675b9804d
    Err402:
      description: Insufficient balance
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: insufficient_balance_error
              message: insufficient balance (1008)
              http_code: '402'
            request_id: 021792308678142a2c883cf675b9804d
    Err422:
      description: >-
        Input contains sensitive content / All images withheld by the content
        safety check
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            input_sensitive:
              summary: Input contains sensitive content
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: 'input content failed safety check: prompt (1026)'
                  http_code: '422'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: All images withheld by the content safety check
              value:
                type: error
                error:
                  type: unprocessable_entity_error
                  message: >-
                    no image generated: all 2 images failed content safety check
                    (1027)
                  http_code: '422'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
    Err429:
      description: Rate limited
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          example:
            type: error
            error:
              type: rate_limit_error
              message: rate limit exceeded(IPM) (1002)
              http_code: '429'
            request_id: 021792308678142a2c883cf675b9804d
    Err500:
      description: Server error
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/OaiError'
          examples:
            server_error:
              summary: Server error
              value:
                type: error
                error:
                  type: server_error
                  message: internal error (1000)
                  http_code: '500'
                request_id: 021792308678142a2c883cf675b9804d
            all_images_failed:
              summary: No image generated (server error involved)
              value:
                type: error
                error:
                  type: server_error
                  message: 'no image generated: 1 x 1027, 1 x 1000 (1000)'
                  http_code: '500'
                created: 1792308678
                data:
                  - error:
                      code: '1027'
                      message: output image failed content safety check
                  - error:
                      code: '1000'
                      message: image generation failed
                usage:
                  generated_images: 0
                  total_tokens: 0
                  input_tokens: 0
                  output_tokens: 0
                  input_tokens_details:
                    text_tokens: 0
                    image_tokens: 0
                  output_tokens_details:
                    image_tokens: 0
                request_id: 021792308678142a2c883cf675b9804d
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      description: >-
        `HTTP: Bearer Auth`

        - Security Scheme Type: http

        - HTTP Authorization Scheme: `Bearer API_key`, used to verify account
        information, can be found in [Account Management>API
        Keys](https://platform.minimax.io/user-center/basic-information/interface-key).

````