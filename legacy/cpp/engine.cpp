// cpp/engine.cpp
// Optional WebAssembly compilation command (requires Emscripten SDK):
// emcc cpp/engine.cpp -O3 -s WASM=1 -s EXPORTED_FUNCTIONS="['_updatePhysics', '_checkCollision']" -o js/engine.wasm --no-entry

extern "C" {

    // Updates vertical position using delta-time and clamps terminal velocity
    double updatePhysics(double y, double velocity, double gravity, double dt) {
        velocity += gravity * dt;
        if (velocity > 5.2) velocity = 5.2;
        if (velocity < -5.2) velocity = -5.2;
        return y + (velocity * dt);
    }

    // Deterministic AABB (Axis-Aligned Bounding Box) Collision Detection
    bool checkCollision(
        double px, double py, double pSize,
        double lx, double ly, double lWidth, double lHeight
    ) {
        return (px < lx + lWidth &&
                px + pSize > lx &&
                py < ly + lHeight &&
                py + pSize > ly);
    }
}