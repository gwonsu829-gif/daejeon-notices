# 대전 입주 지도

## 데이터 범위
2026-12-18 02:35 KST 수집본을 기준으로 시설을 수동 대조했다. 지도는 public/sites.mjs에 검증된 공고 ID만 사용한다. 첨부가 변경되거나 24시간이 지나면 목록에서만 확인한다. 등록 전에는 주소, 대상 호실, 공고 기간, 첨부 해시, 건물 위치를 새로 대조한다. 상시 모집은 공실 확정이 아니다.

- 장영실관·다산관은 [진흥원 공고](https://www.djbea.or.kr/mps/bizTskPbnc/view?tsk_pbnc_id=2026-0165&menuKey=TOfnnvp207)의 HWP 대상 호실 및 건물위치와 [대전시 사업위치](https://www.daejeon.go.kr/bud/financeinfo/detailBusinessInfoPopup.do?accountingYear=2026&detailBusinessCode=6300000200830964)를 대조했다. 두 주소를 한 공고에 연결한다.
- 사회적경제혁신타운은 [현 시설 안내](https://djse.or.kr/app/page/index?md_id=introduce)와 2026-0119의 43번만 사용한다. 2025-0110의 47번은 제외한다.
- 안녕센터는 유성구 공고 PDF의 주요 시설 안내를 사용한다.
- 한남대는 LH 교내 입주 공고와 혁신파크 HUB동 위치를 사용한다. 동별 출입구를 의미하지 않는다.
- 서구는 [기업마당](https://bizinfo.go.kr/biz/bizb/selectBIZB200Detail.do?mvnEntrprsRcritPblancId=MVNP_000000000000885)과 목원대 캠퍼스타운 OSM 이름을 대조했다.
- [주소 건물 레이어](https://www.arcgis.com/home/item.html?id=b2c7a37bac8d4e40a85435b3f3d96d05)는 온라인 위치 대조용이다. 배포용 윤곽은 OSM에서만 가져왔다. 장영실관, 캠퍼스타운은 주소 기준점이 들어가는 건물을 채색한다. 다른 곳은 기준점만 표시한다.

## 재생성
[Geofabrik South Korea](https://download.geofabrik.de/asia/south-korea.html)의 2026-12-16 PBF를 tmp/kr.osm.pbf로, [Mapzen Terrain](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N36/N36E127.hgt.gz)을 tmp/dj.hgt.gz로 준비한다. Python 3.12에서 osmium, numpy, shapely, Pillow를 설치하고 python extract-map.py를 실행한다. PBF 또는 시설 중심이 변경되면 기존 tmp/osm-full.json 캐시를 별도로 옮기고 다시 실행한다.

public/block0.json ~ block5.json은 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 기반 가공 데이터로 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)에 따라 제공한다. 원점은 경도 127.4, 위도 36.38이며 동쪽과 남쪽을 양수로 간주한다. 로컬 평면 근사 좌표로 측량에 적합하지 않다. public/relief.webp는 OSM과 [Mapzen 표고 자료](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)를 조합한 음영도다. 실제 높이 정보가 없는 건물의 표시 높이와 나무는 모형 표현용이다.
