"""씬별 추출 설정.

각 part 규칙 (먼저 나온 part가 레이어를 먼저 가져감):
  id       출력 파일명 (assets/<slug>/<id>.webp)
  depth    2.5D 깊이 제안값 (0 = 기준면, 음수 = 뒤, 양수 = 앞). 코드에서 조정
  range    최상위 레이어 인덱스 구간 [a, b) 또는 구간 리스트
  paths    그룹 경로 ("시계/그룹 1"). 해당 레이어와 하위 전체
  names    레이어 이름 (어느 깊이든). "*" 와일드카드 허용
  within   names 매칭을 bbox [x1, y1, x2, y2] 안쪽 레이어로 제한 (중심점 기준)
  pivot    회전 중심 (PSD 픽셀 좌표). 코드에서 transform-origin으로 사용
  rest     True면 아직 아무 part도 가져가지 않은 나머지 전부
  exclude  True면 매칭된 레이어를 어떤 이미지에도 넣지 않음 (디자인 수정 예정인 요소)
  stars    True면 작은 별 점을 검출해 좌표를 JSON(part.stars)에 기록하고 이미지에서 지움 → 웹에서 반짝임 셰이더로 그림
  effect   웹 셰이더 효과 이름 (예: "water" 물결). JSON part.effect 로 전달
  mirror   {"names": [...], "axis": x} 한쪽에만 있는 장식을 좌우 반전해 대칭 위치에 덧그림 (PSD 누락 보완)
  unclip   True면 기준 레이어와 떨어진 클리핑 레이어의 클리핑을 풀고 전체 모양으로 렌더
  clip     n → JSON part.clip. 웹에서 같은 번호 mask 부품 모양 안쪽에만 그림 (스텐실). 보통 unclip 과 함께
  mask     n → 이 규칙의 레이어(클리핑 기준 모양)를 흰색 마스크로만 내보냄. 레이어를 차지하지 않아 다른 부품에도 그대로 들어감
  overlay  True면 이 부품이 다른 부품의 레이어 사이에 끼어 있어도 그 부품을 조각내지 않음 (위에 덮어 그려도 티 안 나는 빛 등.
           알라딘 전시대 불빛 — 빼내면 위쪽 금빛 테두리가 기준 모양과 떨어져 사라졌음)
  (검사: python tools/extract.py --check-clip — 클리핑 레이어가 기준과 떨어져 안 그려지는 부품을 렌더 없이 찾음)
특수 규칙:
  buttons  True면 버튼 텍스트(장바구니 추가 등) 주변 도형을 btn-* part로 자동 추출
텍스트(type) 레이어는 항상 이미지에서 빠지고 JSON texts로 기록된다.
"""

BUTTON_TEXTS = {"장바구니 추가": "btn-cart", "전화 주문": "btn-phone", "18K 로즈 골드": "btn-option", "전시관 입장": "btn-enter"}

CONFIG = {
    # ───────────────────────── 여정 ─────────────────────────
    # 깊이 규칙: 서로 맞닿는 부품은 같은 깊이 (다르면 패럴랙스로 이음새가 미끄러짐).
    # 깊이 차이는 공중에 떠 있어 아무것과도 맞닿지 않는 요소(하늘, 패널 등)에만 준다.
    # 인트로는 그룹 없이 레이어가 섞여 있어, 쌓임 순서를 지키는 연속 구간으로만 나눈다.
    "intro": [
        {"id": "sky", "depth": -600, "range": [0, 4]},
        {"id": "stars", "depth": -600, "range": [4, 5], "stars": True},  # 별은 셰이더로 반짝임, 안개만 이미지로 남김
        {"id": "clouds", "depth": -600, "range": [5, 9]},
        {"id": "hills", "depth": 0, "range": [9, 77]},
        {"id": "lake", "depth": 0, "range": [77, 86], "effect": "water"},  # 물 + 불빛 반사 (물결 셰이더)
        {"id": "deck", "depth": 0, "range": [86, 89]},  # 다리 바닥 (물결 제외)
        # ⚠️ 인덱스 구간은 PSD 레이어 순서에 묶여 있다. PSD 를 수정해 레이어가 추가/삭제되면 번호가 밀리므로
        #    tools/_inspect 의 레이어 목록과 비교해 경계 레이어 이름이 같은지 확인하고 고칠 것.
        #    (2026-11-25 22:43 사용자 수정: 오른쪽 2층 탑 지붕 아랫단 레이어 3개가 116~118 에 추가 → 116 이후 +3)
        # 성 정문: 클릭 시 문짝이 바깥(관람자 쪽)으로 열린다. 피벗 = 문짝 바깥쪽 경첩
        #   564 Rectangle 1 복사(안쪽 금색 판) / 565 Shape 1, 566 모양 115, 568 모양 6 = 오른쪽 문짝
        #   567 모양 115 복사, 569 모양 6 복사 4 = 왼쪽 문짝 / 570 사각형 159 = 가운데 이음선
        {"id": "castle-door-l", "depth": 0, "range": [[567, 568], [569, 570]], "pivot": [923, 698]},
        {"id": "castle-door-r", "depth": 0, "range": [[565, 567], [568, 569]], "pivot": [1005, 698]},
        {"id": "castle-door-seam", "depth": 0, "range": [570, 571]},
        {"id": "castle-door-inner", "depth": 0, "range": [564, 565]},
        {"id": "castle", "depth": 0, "range": [89, 564]},
        {"id": "castle-b", "depth": 0, "range": [571, 603]},  # 문보다 위에 그려지는 성 레이어 (순서 유지)
        {"id": "bridge", "depth": 0, "range": [603, 703]},
        # 성 앞 등불·계단 등 (다리 위에 그려짐).
        {"id": "castle-front", "depth": 0, "range": [703, 903]},
    ],
    "gate": [
        {"id": "door-l", "depth": 0, "paths": ["문_L"], "pivot": [536, 596]},
        {"id": "door-r", "depth": 0, "paths": ["문_R"], "pivot": [1384, 596]},
        {"id": "pillars", "depth": 0, "paths": ["기둥1", "기둥1 복사"]},
        {"id": "btn-enter", "depth": 0, "buttons": True, "exclude": True},  # DOM 버튼으로 구현
        {"id": "building", "depth": 0, "range": [0, 14]},
        {"id": "ground", "depth": 0, "range": [14, 23]},
        {"id": "front", "depth": 0, "range": [23, 42]},
    ],
    "collection": [
    # 컬렉션 패널: heirest 식 호버(틀 고정, 안쪽 제품·장식·제목이 따로 움직임)를 위해 패널마다
    #   <panel>-title(제목) / <panel>-product(제품) / <panel>-deco(물결 등 장식) / <panel>(틀·뒷판, 나머지) 로 나눈다.
    #   틀은 제품 위·아래에 모두 있어 <panel>, <panel>__2 … 조각으로 자동 분할된다. (2026-11-27)
    #   웹 JourneyWorld.partsOf(id) 는 <id>__N 과 <id>-* 를 함께 모은다.
    #   제품·장식·제목·빛은 PSD 에서 패널 뒷판(사각형 40/39)에 클리핑돼 있다 → "unclip" 으로 전체 모양을 뽑고
    #   "clip": n 을 달아 웹에서 같은 번호의 "<panel>-mask"(뒷판 모양) 안쪽만 보이게 한다 (스텐실).
    #   빛(레이어 44·46·56~59, 뒷판에 클리핑된 큰 빛/그림자)은 쌓임 순서에 맞춰 deco 또는 -light 에 넣는다.
    {"id": "panel-watches-mask", "depth": -60, "mask": 1, "names": ["사각형 40"], "within": [470, 150, 770, 610]},
    {"id": "panel-watches-title", "depth": -60, "unclip": True, "clip": 1, "names": ["Watches"], "within": [470, 150, 770, 610]},
    {"id": "panel-watches-product", "depth": -60, "unclip": True, "clip": 1, "names": ["반클리프_워치"], "within": [470, 150, 790, 610]},
    {"id": "panel-watches-deco", "depth": -60, "unclip": True, "clip": 1, "within": [0, 0, 1160, 1080],
     "names": ["모양 119 복사 2", "모양 120 복사 2", "모양 121 복사 2", "모양 122 복사 2", "모양 123 복사 2", "모양 135 복사",
               "레이어 56"]},
    {"id": "panel-watches", "depth": -60, "paths": ["카테고리 3"]},

    {"id": "panel-fragrance-mask", "depth": -60, "mask": 2, "names": ["사각형 40"], "within": [1180, 150, 1480, 610]},
    {"id": "panel-fragrance-title", "depth": -60, "unclip": True, "clip": 2, "names": ["Fragrance"], "within": [1180, 150, 1480, 610]},
    {"id": "panel-fragrance-product", "depth": -60, "unclip": True, "clip": 2, "names": ["반클리프_향수"], "within": [1160, 150, 1480, 720]},
    {"id": "panel-fragrance-deco", "depth": -60, "unclip": True, "clip": 2, "within": [733, 0, 1920, 1080],
     "names": ["모양 119 복사 3", "모양 120 복사 3", "모양 121 복사 3", "모양 122 복사 3", "모양 123 복사 3",
               "모양 128 복사", "모양 130 복사", "모양 133 복사", "모양 134 복사", "레이어 58"]},
    {"id": "panel-fragrance", "depth": -60, "paths": ["그룹 1 복사"]},

    {"id": "panel-highjewelry-mask", "depth": 0, "mask": 3, "names": ["사각형 39"], "within": [240, 290, 730, 860]},
    {"id": "panel-highjewelry-light", "depth": 0, "unclip": True, "clip": 3, "names": ["레이어 44"], "within": [150, 190, 520, 890]},
    {"id": "panel-highjewelry-title", "depth": 0, "unclip": True, "clip": 3, "names": ["High Jewelry"], "within": [240, 290, 730, 1060]},
    {"id": "panel-highjewelry-product", "depth": 0, "unclip": True, "clip": 3, "names": ["반클리프_하이주얼리"], "within": [240, 290, 730, 1060]},
    {"id": "panel-highjewelry-deco", "depth": 0, "unclip": True, "clip": 3, "within": [0, 0, 1236, 1080],
     "names": ["모양 119 복사", "모양 120 복사", "모양 121 복사", "모양 122 복사", "모양 123 복사", "모양 135", "레이어 57"]},
    {"id": "panel-highjewelry", "depth": 0, "paths": ["카테고리1"]},

    {"id": "panel-jewelry-mask", "depth": 0, "mask": 4, "names": ["사각형 39 복사"], "within": [1230, 310, 1700, 860]},
    {"id": "panel-jewelry-title", "depth": 0, "unclip": True, "clip": 4, "names": ["Jewelry"], "within": [1230, 290, 1720, 860]},
    {"id": "panel-jewelry-light", "depth": 0, "unclip": True, "clip": 4, "names": ["레이어 46"], "within": [1100, 200, 1920, 930]},
    {"id": "panel-jewelry-product", "depth": 0, "unclip": True, "clip": 4, "names": ["반클리프_빈티지 알함브라 이어링_6"], "within": [1300, 590, 1650, 750]},
    {"id": "panel-jewelry-deco", "depth": 0, "unclip": True, "clip": 4, "within": [842, 0, 1920, 1080],
     "names": ["모양 119", "모양 120", "모양 121", "모양 122", "모양 123",
               "모양 128", "모양 129", "모양 130", "모양 131", "모양 132", "모양 133", "모양 134", "레이어 59"]},
    {"id": "panel-jewelry", "depth": 0, "paths": ["카테고리2"]},
        # 가운데 받침대 연출 (2026-11-27): 나비가 날아다니고 금빛 연기 띠가 제품을 휘감는다 (잔잔하게)
        #   피벗 = 가운데 클로버 중심 (연기 띠가 이 세로축을 중심으로 돌아 휘감는 느낌)
        {"id": "center-butterfly-l", "depth": -150, "names": ["모양 113"], "within": [740, 560, 1280, 1030]},
        {"id": "center-butterfly-tr", "depth": -150, "names": ["모양 115"], "within": [740, 560, 1280, 1030]},
        {"id": "center-butterfly-br", "depth": -150, "names": ["모양 114"], "within": [740, 560, 1280, 1030]},
        {"id": "center-swirl-top", "depth": -150, "names": ["모양 116", "모양 116 복사"], "within": [740, 560, 1280, 1030],
         "pivot": [979, 760]},
        {"id": "center-swirl-bottom", "depth": -150, "names": ["모양 117", "모양 117 복사"], "within": [740, 560, 1280, 1030],
         "pivot": [979, 900]},
        {"id": "center-sparkle", "depth": -150, "names": ["레이어 55"], "within": [740, 560, 1280, 1030]},
        # 가운데 클로버 이어링만 따로 (2026-11-29 "제품 이미지는 모두 공식 사이트에서" → 공식 사진으로 교체하려고)
        {"id": "pedestal-clover", "depth": -150, "names": ["반클리프_빈티지 알함브라 이어링_6"], "within": [880, 690, 1080, 890]},
        {"id": "pedestal", "depth": -150,  # 가운데 클로버 + 받침 다리 (바닥에 놓여 있어 홀과 같은 깊이)
         "names": ["반클리프_빈티지 알함브라 이어링_6", "사각형 41", "사각형 41 복사"], "within": [880, 690, 1080, 890]},
        {"id": "hall", "depth": -150, "rest": True},
    ],
    # ───────────────────────── 동화 씬 ─────────────────────────
    "cinderella": [
        {"id": "back", "paths": ["뒤로가기"], "exclude": True},
        {"id": "clock-hand-minute", "depth": -195, "paths": ["시계/그룹 1"], "pivot": [960, 345]},
        {"id": "clock-hand-hour", "depth": -195, "paths": ["시계/그룹 2"], "pivot": [960, 345]},
        # 최상위 삼각형 빛 조각도 시계 테두리의 별과 함께 움직인다.
        {"id": "clock-sparkles", "depth": -190, "paths": [
            "시계/그룹 11", "삼각형 1", "삼각형 1 복사", "삼각형 1 복사 2", "삼각형 1 복사 3", "삼각형 1 복사 4",
        ]},
        {"id": "clock-face", "depth": -200, "paths": ["시계"]},
        {"id": "clover-1", "depth": 20, "paths": ["계단 클로버/그룹 13/그룹 4"]},
        {"id": "clover-2", "depth": 20, "paths": ["계단 클로버/그룹 13/그룹 3"]},
        {"id": "clover-3", "depth": 20, "paths": ["계단 클로버/그룹 13/그룹 5"]},
        {"id": "clover-4", "depth": 20, "paths": ["계단 클로버/그룹 14/그룹 4 복사"]},
        {"id": "clover-5", "depth": 20, "paths": ["계단 클로버/그룹 14/그룹 3 복사"]},
        {"id": "clover-6", "depth": 20, "paths": ["계단 클로버/그룹 14/그룹 5 복사"]},
        {"id": "carriage-l", "depth": -100, "paths": ["호박마차 복사"]},
        {"id": "carriage-r", "depth": -100, "paths": ["호박마차"]},
        {"id": "wall", "depth": -50, "range": [0, 5]},  # room과 같은 평면에서 기둥 경계를 맞춘다.
        {"id": "room", "depth": -50, "rest": True},
    ],
    "aladdin": [
        {"id": "back", "paths": ["뒤로가기"], "exclude": True},
        {"id": "lamp-lid", "depth": 60, "paths": ["램프/램프뚜껑"]},
        {"id": "lamp", "depth": 60, "paths": ["램프"]},
        {"id": "lamp-base", "depth": 60, "paths": ["램프 받침대"]},
        {"id": "perfume-gardenia", "depth": 0, "names": ["반클리프_가드니아 페탈"]},
        {"id": "perfume-gardenia-glow", "depth": -5, "names": ["반클리프_가드니아 페탈 복사"]},
        {"id": "perfume-fleur", "depth": -60, "names": ["반클리프_향수"]},
        {"id": "perfume-california", "depth": -180, "names": ["반클리프_향수3"]},
        {"id": "perfume-rose", "depth": -120, "names": ["반클리프_향수2"]},
        # 전시대 바위 윗면의 불빛 웅덩이 (`타원 1`/`타원 1 복사`, 바위 윗면 모양 `모양 15`/`모양 98` 에 클리핑).
        # 2026-11-29 사용자 "연기 뒤에 있는 불빛들은 연기 나오면서 같이 등장" → 따로 뽑아 웹에서 램프 연기와 함께 나타나게.
        # 클리핑은 unclip + clip/mask 로 (웹 스텐실). mask 번호 5~8 (컬렉션 1~4 와 겹치지 않게). 전시대 규칙보다 먼저 와야 함
        {"id": "light-display-1-mask", "depth": 0, "mask": 5, "names": ["모양 15"], "within": [894, 825, 1931, 969]},
        {"id": "light-display-1", "depth": 0, "unclip": True, "clip": 5, "overlay": True, "names": ["타원 1"], "within": [1078, 813, 1701, 896]},
        {"id": "light-display-2-mask", "depth": -60, "mask": 6, "names": ["모양 98"], "within": [793, 680, 1424, 720]},
        {"id": "light-display-2", "depth": -60, "unclip": True, "clip": 6, "overlay": True, "names": ["타원 1 복사"], "within": [917, 677, 1373, 712]},
        {"id": "light-display-3-mask", "depth": -120, "mask": 7, "names": ["모양 15"], "within": [1321, 605, 2078, 736]},
        {"id": "light-display-3", "depth": -120, "unclip": True, "clip": 7, "overlay": True, "names": ["타원 1"], "within": [1455, 594, 1913, 658]},
        {"id": "light-display-6-mask", "depth": -180, "mask": 8, "names": ["모양 98"], "within": [1195, 471, 1826, 511]},
        {"id": "light-display-6", "depth": -180, "unclip": True, "clip": 8, "overlay": True, "names": ["타원 1 복사"], "within": [1319, 468, 1775, 503]},
        # 전시대 원판(향수가 올라가는 크림색 원통)은 따로 — PSD 쌓임 순서가 바위 윗면 < 불빛 < 원판 이라,
        # 불빛을 전시대 전체 위에 그리면 원판까지 덮여 빛바래 보였음. 원판을 빼면 불빛이 그 아래로 들어감
        {"id": "display-1-disc", "depth": 0, "paths": ["1번째 전시대/전시대"]},
        {"id": "display-3-disc", "depth": -120, "paths": ["3번째 전시대/전시대"]},
        {"id": "display-2-disc", "depth": -60, "within": [950, 650, 1270, 715],
         "names": ["타원 5 복사", "타원 4 복사", "레이어 28 복사", "레이어 29 복사", "모양 28 복사", "타원 3 복사", "레이어 27 복사", "레이어 26 복사", "모양 27 복사", "타원 2 복사"]},
        {"id": "display-6-disc", "depth": -180, "within": [1350, 440, 1670, 505],
         "names": ["타원 5 복사", "타원 4 복사", "레이어 28 복사", "레이어 29 복사", "모양 28 복사", "타원 3 복사", "레이어 27 복사", "레이어 26 복사", "모양 27 복사", "타원 2 복사"]},
        {"id": "display-1", "depth": 0, "paths": ["1번째 전시대"]},
        {"id": "display-2", "depth": -60, "paths": ["2번째 전시대"]},
        {"id": "display-3", "depth": -120, "paths": ["3번째 전시대"]},
        {"id": "display-6", "depth": -180, "paths": ["6번째 전시대"]},
        {"id": "display-4", "depth": -220, "paths": ["4번째 전시대"]},
        {"id": "display-5", "depth": -240, "paths": ["5번째 전시대"]},
        {"id": "smoke", "depth": -150, "paths": ["연기"]},
        {"id": "stars", "depth": -500, "paths": ["별"]},
        {"id": "cloud-tl", "depth": -300, "paths": ["왼쪽 상단  구름"]},
        {"id": "moon", "depth": -600, "paths": ["모양 87"]},
        # 사슬 연결 고리는 PSD 최상위 레이어라 전등 묶음에 함께 넣는다.
        {"id": "lantern-big", "depth": 40, "paths": ["큰 전등", "타원 13"], "pivot": [1818, 0]},
        {"id": "lantern-small", "depth": 30, "paths": ["작은 전등"], "pivot": [1697, 0]},
        {"id": "deco-bl", "depth": 100, "paths": ["왼쪽 하단 장식"]},
        {"id": "deco-br", "depth": 100, "paths": ["오른쪽 하단 장식"]},
        {"id": "ribbon", "depth": -250, "names": ["레이어 109"]},
        {"id": "sky", "depth": -600, "rest": True},
    ],
    "mermaid": [
        {"id": "jewel-center", "depth": 5, "names": ["반클리프_이어링"]},
        {"id": "jewel-l1", "depth": 45, "names": ["반클리프_이어링2"]},
        {"id": "jewel-l2", "depth": -35, "names": ["반클리프_이어링3"]},
        {"id": "jewel-r2", "depth": -35, "names": ["반클리프_이어링4"]},
        {"id": "jewel-r1", "depth": 45, "names": ["반클리프_이어링5"]},
        # 조개 뚜껑 열림 연출은 삭제(2026-11-26) → 뚜껑(-top)을 따로 나누지 않는다.
        # (나누면 가운데 조개에 클리핑된 빛 레이어 25 가 기준과 떨어져 사라졌음)
        {"id": "shell-center", "depth": 0, "paths": ["가운데 조개"]},
        {"id": "shell-l1", "depth": 40, "paths": ["L_1번째 조개"]},
        {"id": "shell-l2", "depth": -40, "paths": ["L_2번째 조개"]},
        {"id": "shell-r1", "depth": 40, "paths": ["R_1번쨰 조개"]},
        {"id": "shell-r2", "depth": -40, "paths": ["R_2번째 조개"]},
        {"id": "spot-l", "depth": -200, "paths": ["왼쪽 스포트라이트"]},
        {"id": "spot-c", "depth": -200, "paths": ["중간 스포트라이트"]},
        {"id": "spot-r", "depth": -200, "paths": ["오른쪽 스포트라이트"]},
        {"id": "bubble-1", "depth": -100, "paths": ["작은비눗방울_G"]},
        {"id": "bubble-2", "depth": -100, "paths": ["비눗방울_2"]},
        {"id": "bubble-3", "depth": -100, "paths": ["비눗방울_2 복사"]},
        {"id": "bubble-4", "depth": -100, "paths": ["작은 비눗방울"]},
        {"id": "bubble-5", "depth": -100, "paths": ["작은 비눗방울 복사 2"]},
        {"id": "bubble-6", "depth": -100, "paths": ["작은 비눗방울 복사"]},
        {"id": "bubble-7", "depth": -100, "paths": ["작은비눗방울_"]},
        {"id": "bubble-8", "depth": -150, "paths": ["L_작은 비눗방울 실루엣_G"]},
        {"id": "bubble-9", "depth": -150, "paths": ["중간 작은 비눗방울 실루엣_G"]},
        {"id": "bubble-10", "depth": -150, "paths": ["중간 작은 비눗방울 실루엣 하단_G"]},
        {"id": "bubble-11", "depth": -150, "paths": ["R_비눗방울 전체 상단_G"]},
        {"id": "bubble-12", "depth": -150, "paths": ["R_비눗방울 전체 하단_G"]},
        {"id": "surface", "depth": -400, "names": ["위쪽 물결"]},
        {"id": "floor", "depth": -20, "names": ["바닥 물결"]},
        {"id": "fog", "depth": -50, "names": ["레이어 26"]},
        {"id": "rock-l", "depth": 80, "names": ["왼쪽 돌"]},
        {"id": "rock-r", "depth": 80, "names": ["오른쪽 돌_해초"]},
        {"id": "rock-bl", "depth": 140, "names": ["왼쪽 히딘 돌_해초"]},
        {"id": "rock-br", "depth": 140, "names": ["오른쪽 하단 돌_헤초"]},
        {"id": "sea", "depth": -600, "rest": True},
    ],
    "rapunzel": [
        {"id": "jewel-center", "depth": 5, "names": ["반클리프_매직 알함브라 펜던트"]},
        {"id": "jewel-l2", "depth": -55, "names": ["반클리프_옐로우 골드, 마더오브펄"]},
        {"id": "jewel-r2", "depth": -55, "names": ["반클리프_로즈 골드, 마더오브펄"]},
        {"id": "jewel-l1", "depth": -115, "names": ["반클리프_화이트 골드, 칼세도니"]},
        {"id": "jewel-r1", "depth": -115, "names": ["반클리프_화이트 골드, 마더오브펄"]},
        {"id": "lantern-center-sun", "depth": 0, "paths": ["가운데 전등/햇빛"]},
        {"id": "lantern-center", "depth": 0, "paths": ["가운데 전등"]},
        {"id": "lantern-l2-sun", "depth": -60, "paths": ["L_2번째 전등/햇빛"]},
        {"id": "lantern-l2", "depth": -60, "paths": ["L_2번째 전등"]},
        {"id": "lantern-r2-sun", "depth": -60, "paths": ["R_2번째 전등/햇빛"]},
        {"id": "lantern-r2", "depth": -60, "paths": ["R_2번째 전등"]},
        {"id": "lantern-l1-sun", "depth": -120, "paths": ["L_1번째 전등/햇빛"]},
        {"id": "lantern-l1", "depth": -120, "paths": ["L_1번째 전등"]},
        {"id": "lantern-r1-sun", "depth": -120, "paths": ["R_1번째 전등/햇빛"]},
        {"id": "lantern-r1", "depth": -120, "paths": ["R_1번째 전등"]},
        # 2026-11-26 사용자 수정: 휘감는 연기(그룹 2) 삭제 → 빛기둥 + 연기 조각 3개로 교체
        # 빛기둥: 가운데 전등 뒤 세로 빛 (호버할 때만 보임, SPEC 6-8)
        {"id": "lantern-center-beam", "depth": -10,
         "names": ["사각형 2", "사각형 2 복사", "사각형 2 복사 2", "사각형 3"], "within": [800, -20, 1120, 600]},
        # 연기 조각: 등장 시 제품을 휘감은 뒤 이 자리에 안착 (SPEC 6-8)
        {"id": "wisp-top", "depth": -30, "names": ["모양 40"], "within": [800, -20, 1120, 240]},
        {"id": "wisp-l", "depth": -30, "names": ["모양 41"], "within": [680, 400, 900, 620]},
        {"id": "wisp-r", "depth": -30, "names": ["모양 42"], "within": [1020, 260, 1300, 620]},
        {"id": "smoke", "depth": -200, "paths": ["연기"]},
        {"id": "stars", "depth": -500, "paths": ["별"], "stars": True},  # 작은 별 점 → 반짝임 셰이더 (인트로와 같은 방식)
        {"id": "moon", "depth": -450, "paths": ["달 장식"]},
        {"id": "clouds", "depth": -400, "paths": ["구름"]},
        {"id": "lake", "depth": 50, "paths": ["그룹 1"], "effect": "water"},  # 호수 반사 물결 (SPEC 6-8)
        {"id": "lake-glow", "depth": 40, "names": ["모양 28"]},
        {"id": "sky", "depth": -800, "rest": True},
    ],
    # ───────────────────────── 상세 ─────────────────────────
    "cinderella-detail": [
        {"id": "product", "depth": 10, "names": ["반클리프_워치"], "within": [840, 230, 1080, 610]},
        {"id": "btn", "depth": 20, "buttons": True, "exclude": True},  # CTA는 DOM 버튼 (장바구니 추가 / 전화 주문 통일)
        {"id": "nav-prev", "depth": 20, "paths": ["circle_pagenation/L"]},
        {"id": "nav-next", "depth": 20, "paths": ["circle_pagenation/R"]},
        {"id": "dots", "depth": 20, "paths": ["페이지네이션"]},
        # 22:45 사용자 수정: 클로버 프레임 삭제, X 만 남김 (다른 상세와 같은 형태) → 추출에 포함
        # 2026-11-26 사용자 수정: X 끝에 장식(모양 1063 ×4) 추가 → 함께 추출
        # 2026-12-02 사용자 수정: X 를 오른쪽 위 모서리(1808~1852, 69~115)로 옮기고 크기 44×46 으로 (라푼젤02 와 같음)
        {"id": "close", "depth": 20, "names": ["선 1042*", "모양 1063*"], "within": [1780, 50, 1900, 140]},
        # 2026-12-02 사용자가 넣은 뒤로가기 그룹 — 웹은 DOM 버튼이라 제외
        {"id": "back", "depth": 20, "paths": ["뒤로가기"], "exclude": True},
        {"id": "case", "depth": 0, "paths": ["그룹 12"]},
        {"id": "carriage-l", "depth": -100, "paths": ["호박마차 복사"]},
        {"id": "carriage-r", "depth": -100, "paths": ["호박마차"]},
        {"id": "backdrop", "depth": -300, "rest": True},
    ],
    "aladdin-detail": [
        {"id": "back", "paths": ["뒤로가기"], "exclude": True},
        {"id": "product", "depth": 10, "names": ["반클리프_가드니아 페탈"]},
        {"id": "btn", "depth": 20, "buttons": True, "exclude": True},  # CTA는 DOM 버튼 (장바구니 추가 / 전화 주문 통일)
        {"id": "close", "depth": 20, "names": ["선 1042*", "모양 1063*"]},
        # "모양 30" 은 왼쪽 하단 장식 안에도 있어 위치로 한정
        {"id": "nav-prev", "depth": 20, "names": ["모양 30"], "within": [100, 480, 200, 600]},
        {"id": "nav-next", "depth": 20, "names": ["모양 30 복사"], "within": [1720, 480, 1820, 600]},
        {"id": "dots-product", "depth": 20, "names": ["타원 1045*"], "within": [680, 800, 740, 820]},
        {"id": "dots", "depth": 20, "names": ["타원 1045*"], "within": [920, 1030, 1000, 1055]},
        {"id": "tassel-lt", "depth": 5, "paths": ["L_상단 테슬"], "pivot": [296, 333]},
        {"id": "tassel-lb", "depth": 5, "paths": ["L_하단 테슬"], "pivot": [264, 903]},
        {"id": "tassel-rt", "depth": 5, "paths": ["R_상단 테슬"], "pivot": [1634, 332]},
        {"id": "tassel-rb", "depth": 5, "paths": ["R_하단 테슬"], "pivot": [1661, 904]},
        # 2026-11-26 사용자 수정: 양탄자 좌우 말린 끝 안쪽 그림자(모양 199) 추가 → 양탄자와 함께 움직이도록 포함
        # 모양 196·197도 배경 배율이 달라질 때 따로 드러나지 않도록 카페트에 포함한다.
        {"id": "carpet", "depth": 0, "paths": ["카페트", "모양 196", "모양 196 복사", "모양 197"], "names": ["모양 199", "모양 199 복사"]},
        {"id": "backdrop", "depth": -300, "rest": True},
    ],
    "mermaid-detail": [
        {"id": "product", "depth": 10, "names": ["반클리프_이어링"]},
        {"id": "btn", "depth": 20, "buttons": True, "exclude": True},  # CTA는 DOM 버튼 (장바구니 추가 / 전화 주문 통일)
        {"id": "close", "depth": 20, "names": ["선 1042*"]},
        {"id": "nav-prev", "depth": 20, "paths": ["circle_pagenation/L"]},
        {"id": "nav-next", "depth": 20, "paths": ["circle_pagenation/R"]},
        {"id": "dots", "depth": 20, "names": ["타원 1045*"]},
        # 레이어 25 = 조개 그룹에 클리핑된 조개 안쪽 빛. 따로 떨어지면 안 그려져 조개가 파랗게 보였음 (2026-11-27 수정)
        {"id": "shell", "depth": 0, "paths": ["조개"], "names": ["레이어 25"]},
        {"id": "backdrop", "depth": -300, "rest": True},
    ],
    "rapunzel-detail": [
        # 2026-11-30 사용자가 PSD 에 넣은 뒤로가기 그룹 — 웹은 DOM 버튼(BackButton)이라 제외 (배경에 합쳐지지 않게 맨 앞에서 차지)
        {"id": "back", "depth": 20, "paths": ["뒤로가기"], "exclude": True},
        {"id": "product", "depth": 10, "names": ["반클리프_네크리스5"]},
        {"id": "btn", "depth": 20, "buttons": True, "exclude": True},  # CTA는 DOM 버튼 (장바구니 추가 / 전화 주문 통일)
        # 닫기 X = 선 + 클로버 점 4개(모양 1063*) — 점이 빠지면 뒷배경에 남아 예전 자리에 X 가 하나 더 보임 (웹 X 는 DOM CloseButton)
        {"id": "close", "depth": 20, "names": ["선 1042*", "모양 1063*"], "within": [1780, 80, 1890, 180]},
        {"id": "nav-prev", "depth": 20, "names": ["모양 30"], "within": [30, 480, 130, 600]},
        {"id": "nav-next", "depth": 20, "names": ["모양 30 복사"], "within": [1790, 480, 1890, 600]},
        {"id": "dots", "depth": 20, "names": ["타원 1045*"]},
        # 전등 = "그룹 6" (2026-12-01 확인: 예전 "그룹 1" 은 반짝이 별 그룹이라 전등이 뒷배경에 합쳐져 있었음 → 전등만 옮기기·화면 채우기 불가)
        {"id": "lantern", "depth": 0, "paths": ["그룹 6"]},
        {"id": "backdrop", "depth": -300, "rest": True},
    ],
}
