CXX      ?= g++
CXXFLAGS := -std=c++17 -O3 -Wall -Wextra -Icpp

test:
	@mkdir -p build
	$(CXX) $(CXXFLAGS) tests/test_core.cpp cpp/game_core.cpp -o build/test_core
	./build/test_core

wasm:
	emcc cpp/game_core.cpp cpp/wasm_api.cpp -std=c++17 -O3 --no-entry -sMODULARIZE=1 -sEXPORT_NAME=createQGS -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU32 -o js/qgs_core.js

dist: test wasm
	rm -rf dist && mkdir -p dist/js dist/css
	cp index.html manifest.webmanifest sw.js dist/
	cp css/style.css dist/css/
	cp js/app.js js/qgs_core.js js/qgs_core.wasm dist/js/

release: dist
	@mkdir -p dist/release
	@tar -czf dist/release/quantum-shift-web.tar.gz -C dist index.html manifest.webmanifest sw.js css js

serve:
	python3 -m http.server 8000

.PHONY: test wasm dist release serve
