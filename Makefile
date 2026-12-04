CXX      ?= g++
CXXFLAGS := -std=c++20 -O3 -Wall -Wextra -Werror -Icpp
EMFLAGS  := -std=c++20 -O3 -flto -msimd128 -Icpp
EMLINK   := -std=c++20 -O3 -flto -msimd128 --no-entry \
            -sSTRICT -sMODULARIZE=1 -sEXPORT_NAME=createQGS \
            -sENVIRONMENT=web -sALLOW_MEMORY_GROWTH \
            -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU32

test:
	@mkdir -p build
	$(CXX) $(CXXFLAGS) tests/test_core.cpp cpp/game_core.cpp -o build/test_core
	./build/test_core

bench:
	@mkdir -p build
	$(CXX) $(CXXFLAGS) -DQGS_BENCHMARK tests/test_core.cpp cpp/game_core.cpp -o build/bench_core
	./build/bench_core

wasm:
	@mkdir -p build/wasm
	em++ $(EMFLAGS) -c cpp/game_core.cpp -o build/wasm/game_core.o
	em++ $(EMFLAGS) -c cpp/wasm_api.cpp -o build/wasm/wasm_api.o
	em++ build/wasm/game_core.o build/wasm/wasm_api.o $(EMLINK) -o js/qgs_core.js

dist: test wasm
	rm -rf dist && mkdir -p dist/js dist/css
	cp index.html manifest.webmanifest sw.js dist/
	cp css/style.css dist/css/
	cp js/app.js js/qgs_core.js js/qgs_core.wasm dist/js/
	touch dist/.nojekyll

release: dist
	@mkdir -p dist/release
	@tar -czf dist/release/quantum-shift-v4.2-ghpages.tar.gz -C dist .nojekyll index.html manifest.webmanifest sw.js css js

serve:
	python3 -m http.server 8000

.PHONY: test bench wasm dist release serve
