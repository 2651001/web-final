# 전국 공중화장실 정보 지도 검색
- 한 줄 소개 : 영화 보드와 함께 주변이나 원하는 지역의 공중화장실 위치·주소·개방시간을 지도에서 빠르게 찾으려는 친구들을 위한 페이지
- 만든 사람 : 2651001

## 쓰는 API
| API 이름 | 제공기관 | 대표 요청 주소(키 자리는 KEY) | 키 이름 | 발급처와 승인 시간 |
|---|---|---|---|---|
| 행정안전부 공중화장실정보 조회서비스 | 행정안전부 | `https://apis.data.go.kr/1741000/public_restroom_info_v2/info_v2?serviceKey=KEY&pageNo=1&numOfRows=200&type=json` | `PUBLIC_DATA_KEY` | 공공데이터포털 / 신청 후 승인 및 반영 대기 시간 필요 |
| OpenStreetMap Nominatim (주소 좌표 변환) | OpenStreetMap | `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=주소` | 불필요 | OpenStreetMap / 별도 키 불필요(이용 정책 준수) |
| OpenStreetMap Tile & Leaflet (지도 표시) | OpenStreetMap | `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` | 불필요 | OpenStreetMap / 별도 키 불필요 |

## 가져가는 법(받는 사람이 할 일)
1. 이 PR의 Files changed를 확인하고 리뷰 코멘트를 남긴 뒤 Merge합니다.
2. 내 `config.js`의 `PAGES`에 한 줄을 더합니다:<br>{ id: "2651001", name: "전국 공중화장실 정보 지도 검색" },
3. 키는 이 폴더의 `keys.js`(만든 사람의 키)에 있어 따로 할 일이 없습니다.

## 출처
- 행정안전부, 공공데이터포털 공중화장실정보 조회서비스 API
- OpenStreetMap 및 Leaflet 지도 라이브러리