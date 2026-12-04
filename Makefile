CXX      ?= g++
CXXFLAGS := -std=c++20 -O3 -Wall -Wextra -Werror -Icpp
EMFLAGS  := -std=c++20 -O3 -flto -msimd128 --no-entry \
            -sSTRICT -sMODULARIZE=1 -sEXPORT_NAME=createQGS \
            -sENVIRONMENT=web -sALLOW_MEMORY_GROWTH \
            -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU32 \
            --closure=1

test:
	@mkdir -p build
	$(CXX) $(CXXFLAGS) tests/test_core.cpp cpp/game_core.cpp -o build/test_core
	./build/test_core

wasm:
	em++ cpp/game_core.cpp cpp/wasm_api.cpp $(EMFLAGS) -o js/qgs_core.js

wasm-debug:
	em++ cpp/game_core.cpp cpp/wasm_api.cpp -std=c++20 -g -sASSERTIONS \
	     --no-entry -sMODULARIZE=1 -sEXPORT_NAME=createQGS -sENVIRONMENT=web \
	     -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU32 -o js/qgs_core.js

dist: test wasm
	rm -rf dist && mkdir -p dist/js dist/css
	cp index.html manifest.webmanifest sw.js dist/
	cp css/style.css dist/css/
	cp js/app.js js/qgs_core.js js/qgs_core.wasm dist/js/

release: dist
	@mkdir -p dist/release
	@tar -czf dist/release/quantum-shift-v2-web.tar.gz -C dist index.html manifest.webmanifest sw.js css js

serve:
	python3 -m http.server 8000

.PHONY: test wasm wasm-debug dist release serve
