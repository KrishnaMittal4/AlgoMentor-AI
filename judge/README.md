# AlgoMentor Multi-Language Judge Sandbox

Phase 1 isolated execution environment for Python, C++, and Java.

## Supported Languages & Compilers
- **Python**: Python 3.10+ with `sys.settrace` execution tracing and AST security checks
- **C++**: GCC 11+ (`g++ -std=c++17 -O2`) with Wandbox `gcc-head` fallback
- **Java**: OpenJDK 17 (`javac` / `java`) with Wandbox `openjdk-jdk-21+35` fallback

## Building & Running the Judge
```bash
docker build -t algomentor-judge ./judge
docker run -d --name algomentor-sandbox --memory=256m --cpus=1.0 algomentor-judge
```
