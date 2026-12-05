CXX      ?= g++
CXXFLAGS := -std=c++20 -O3 -Wall -Wextra -Werror -Icpp
EMFLAGS  := -std=c++20 -O3 -flto -msimd128 -Icpp
EMLINK   := -std=c++20 -O3 -flto -msimd128 --no-entry \
            -sSTRICT -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createQGS \
            -sENVIRONMENT=web,worker -sALLOW_MEMORY_GROWTH \
            -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU32,HEAPU8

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

dist: test bench wasm
	rm -rf dist && mkdir -p dist/js dist/css dist/assets
	cp index.html manifest.webmanifest sw.js _headers dist/
	cp css/style.css dist/css/
	cp -R js/* dist/js/
	if [ -d assets ]; then cp -R assets/* dist/assets/; fi
	touch dist/.nojekyll

itch: dist
	@mkdir -p dist/release
	@cd dist && python3 -c "import os,zipfile; zf=zipfile.ZipFile('release/quantum-shift-v8.0-itch.zip','w',zipfile.ZIP_DEFLATED); [zf.write(os.path.join(r,f)) for r,_,fs in os.walk('.') if not r.startswith('./release') for f in fs if f!='.nojekyll']; zf.close()"
	@echo "Built itch.io root-index HTML5 zip: dist/release/quantum-shift-v8.0-itch.zip"

release: dist
	@mkdir -p dist/release
	@tar -czf dist/release/quantum-shift-v8.0-apex.tar.gz -C dist .nojekyll _headers index.html manifest.webmanifest sw.js assets css js

serve:
	python3 -m http.server 8000

.PHONY: test bench wasm dist itch release serve
