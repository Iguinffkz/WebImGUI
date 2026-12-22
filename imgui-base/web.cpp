#include <cstdlib>
#include <cstring>
#include <cstdio>
#include <emscripten.h>
#include <emscripten/html5.h>
#include <GLES2/gl2.h>
#include "imgui.h"
#include "imgui_impl_opengl3.h"

void RenderOlarMundo();

static void update_modifiers(ImGuiIO& io, bool ctrl, bool shift, bool alt, bool meta) {
    io.AddKeyEvent(ImGuiMod_Ctrl, ctrl);
    io.AddKeyEvent(ImGuiMod_Shift, shift);
    io.AddKeyEvent(ImGuiMod_Alt, alt);
    io.AddKeyEvent(ImGuiMod_Super, meta);
}

static ImGuiKey key_from_code(const char* code) {
    if (!code) return ImGuiKey_None;
    if (std::strcmp(code, "ArrowLeft") == 0) return ImGuiKey_LeftArrow;
    if (std::strcmp(code, "ArrowRight") == 0) return ImGuiKey_RightArrow;
    if (std::strcmp(code, "ArrowUp") == 0) return ImGuiKey_UpArrow;
    if (std::strcmp(code, "ArrowDown") == 0) return ImGuiKey_DownArrow;
    if (std::strcmp(code, "Enter") == 0) return ImGuiKey_Enter;
    if (std::strcmp(code, "Escape") == 0) return ImGuiKey_Escape;
    if (std::strcmp(code, "Tab") == 0) return ImGuiKey_Tab;
    if (std::strcmp(code, "Backspace") == 0) return ImGuiKey_Backspace;
    if (std::strcmp(code, "Delete") == 0) return ImGuiKey_Delete;
    if (std::strcmp(code, "Space") == 0) return ImGuiKey_Space;
    if (std::strcmp(code, "Home") == 0) return ImGuiKey_Home;
    if (std::strcmp(code, "End") == 0) return ImGuiKey_End;
    if (std::strcmp(code, "PageUp") == 0) return ImGuiKey_PageUp;
    if (std::strcmp(code, "PageDown") == 0) return ImGuiKey_PageDown;
    if (std::strcmp(code, "Insert") == 0) return ImGuiKey_Insert;
    if (std::strcmp(code, "ShiftLeft") == 0) return ImGuiKey_LeftShift;
    if (std::strcmp(code, "ShiftRight") == 0) return ImGuiKey_RightShift;
    if (std::strcmp(code, "ControlLeft") == 0) return ImGuiKey_LeftCtrl;
    if (std::strcmp(code, "ControlRight") == 0) return ImGuiKey_RightCtrl;
    if (std::strcmp(code, "AltLeft") == 0) return ImGuiKey_LeftAlt;
    if (std::strcmp(code, "AltRight") == 0) return ImGuiKey_RightAlt;
    if (std::strcmp(code, "MetaLeft") == 0) return ImGuiKey_LeftSuper;
    if (std::strcmp(code, "MetaRight") == 0) return ImGuiKey_RightSuper;
    if (std::strlen(code) == 4 && code[0] == 'K' && code[1] == 'e' && code[2] == 'y' && code[3] >= 'A' && code[3] <= 'Z') return (ImGuiKey)(ImGuiKey_A + (code[3] - 'A'));
    if (std::strlen(code) == 6 && std::strncmp(code, "Digit", 5) == 0 && code[5] >= '0' && code[5] <= '9') return (ImGuiKey)(ImGuiKey_0 + (code[5] - '0'));
    if (std::strncmp(code, "F", 1) == 0 && std::strlen(code) <= 3) { int n = std::atoi(code + 1); if (n >= 1 && n <= 24) return (ImGuiKey)(ImGuiKey_F1 + n - 1); }
    return ImGuiKey_None;
}

static EM_BOOL mouse(int type, const EmscriptenMouseEvent* e, void*) {
    ImGuiIO& io = ImGui::GetIO();
    io.AddMousePosEvent((float)e->targetX, (float)e->targetY);
    update_modifiers(io, e->ctrlKey, e->shiftKey, e->altKey, e->metaKey);
    if (type == EMSCRIPTEN_EVENT_MOUSEDOWN) io.AddMouseButtonEvent(e->button < 3 ? e->button : 0, true);
    if (type == EMSCRIPTEN_EVENT_MOUSEUP) io.AddMouseButtonEvent(e->button < 3 ? e->button : 0, false);
    return EM_TRUE;
}

static EM_BOOL touch(int type, const EmscriptenTouchEvent* e, void*) {
    ImGuiIO& io = ImGui::GetIO();
    if (e->numTouches > 0) io.AddMousePosEvent((float)e->touches[0].targetX, (float)e->touches[0].targetY);
    update_modifiers(io, e->ctrlKey, e->shiftKey, e->altKey, e->metaKey);
    if (type == EMSCRIPTEN_EVENT_TOUCHSTART) io.AddMouseButtonEvent(0, true);
    if (type == EMSCRIPTEN_EVENT_TOUCHEND || type == EMSCRIPTEN_EVENT_TOUCHCANCEL) io.AddMouseButtonEvent(0, false);
    return EM_TRUE;
}

static EM_BOOL keyboard(int type, const EmscriptenKeyboardEvent* e, void*) {
    ImGuiIO& io = ImGui::GetIO();
    update_modifiers(io, e->ctrlKey, e->shiftKey, e->altKey, e->metaKey);
    ImGuiKey key = key_from_code(e->code);
    if (key != ImGuiKey_None && type != EMSCRIPTEN_EVENT_KEYPRESS) {
        io.AddKeyEvent(key, type == EMSCRIPTEN_EVENT_KEYDOWN);
        io.SetKeyEventNativeData(key, (int)e->keyCode, (int)e->location, (int)e->which);
    }
    if (type == EMSCRIPTEN_EVENT_KEYPRESS && e->charValue[0]) io.AddInputCharactersUTF8(e->charValue);
    return EM_TRUE;
}

static void frame() {
    static bool reported = false;
    double w, h;
    emscripten_get_element_css_size("#canvas", &w, &h);
    emscripten_set_canvas_element_size("#canvas", (int)w, (int)h);
    ImGuiIO& io = ImGui::GetIO();
    io.DisplaySize = ImVec2((float)w, (float)h);
    io.DeltaTime = 1.f / 60.f;
    ImGui_ImplOpenGL3_NewFrame();
    ImGui::NewFrame();
    RenderOlarMundo();
    ImGui::Render();
    if (!reported) {
        const ImDrawData* draw = ImGui::GetDrawData();
        char status[180];
        std::snprintf(status, sizeof(status), "document.getElementById('boot-status').textContent='C++ frame ativo | listas=%d vertices=%d';", draw ? draw->CmdListsCount : -1, draw ? draw->TotalVtxCount : -1);
        emscripten_run_script(status);
        reported = true;
    }
    glViewport(0, 0, (int)w, (int)h);
    glClearColor(0.1f, 0.1f, 0.12f, 1);
    glClear(GL_COLOR_BUFFER_BIT);
    ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData());
}

int main() {
    EmscriptenWebGLContextAttributes a;
    emscripten_webgl_init_context_attributes(&a);
    a.majorVersion = 1;
    a.minorVersion = 0;
    a.alpha = EM_TRUE;
    a.depth = EM_TRUE;
    a.stencil = EM_FALSE;
    EMSCRIPTEN_WEBGL_CONTEXT_HANDLE context = emscripten_webgl_create_context("#canvas", &a);
    if (context <= 0) {
        emscripten_webgl_init_context_attributes(&a);
        context = emscripten_webgl_create_context("#canvas", &a);
    }
    if (context <= 0) {
        emscripten_run_script("document.getElementById('boot-status').textContent='C++ WebGL context FALHOU ao criar';");
        return 1;
    }
    if (emscripten_webgl_make_context_current(context) != EMSCRIPTEN_RESULT_SUCCESS) {
        emscripten_run_script("document.getElementById('boot-status').textContent='C++ WebGL context FALHOU ao ativar';");
        return 1;
    }
    ImGui::CreateContext();
    ImGui::GetIO().IniFilename = nullptr;
    const bool rendererReady = ImGui_ImplOpenGL3_Init("#version 100");
    emscripten_run_script(rendererReady ? "document.getElementById('boot-status').textContent='C++ renderer OpenGL inicializado';" : "document.getElementById('boot-status').textContent='C++ renderer OpenGL FALHOU';");
    emscripten_set_mousedown_callback("#canvas", 0, EM_FALSE, mouse);
    emscripten_set_mouseup_callback("#canvas", 0, EM_FALSE, mouse);
    emscripten_set_mousemove_callback("#canvas", 0, EM_FALSE, mouse);
    emscripten_set_touchstart_callback("#canvas", 0, EM_FALSE, touch);
    emscripten_set_touchmove_callback("#canvas", 0, EM_FALSE, touch);
    emscripten_set_touchend_callback("#canvas", 0, EM_FALSE, touch);
    emscripten_set_touchcancel_callback("#canvas", 0, EM_FALSE, touch);
    emscripten_set_keydown_callback("#canvas", 0, EM_FALSE, keyboard);
    emscripten_set_keyup_callback("#canvas", 0, EM_FALSE, keyboard);
    emscripten_set_keypress_callback("#canvas", 0, EM_FALSE, keyboard);
    emscripten_set_main_loop(frame, 0, false);
}
