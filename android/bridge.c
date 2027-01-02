#include <jni.h>
#include "editor.h"

// One synchronous call on the editor worker. Java retains all six buffers
// and never shares the output with any input or another thread.
JNIEXPORT jint JNICALL
Java_io_github_r0whammer_haenix_local_MainActivity_render(
    JNIEnv *env, jclass type, jobject saved, jobject state, jobject event,
    jobject packages, jobject options, jobject output) {
    (void)type;
    jobject buffers[] = {saved, state, event, packages, options, output};
    uint8_t *data[6];
    size_t length[6];
    for (int i = 0; i < 6; ++i) {
        jlong size = (*env)->GetDirectBufferCapacity(env, buffers[i]);
        data[i] = (*env)->GetDirectBufferAddress(env, buffers[i]);
        if (size < 0 || size > 16777216 || !data[i]) return 0;
        length[i] = (size_t)size;
    }
    blood_thread_enter();
    uint32_t size = editor(data[0], length[0], data[1], length[1], data[2], length[2],
                           data[3], length[3], data[4], length[4], data[5], length[5]);
    blood_thread_leave();
    return size <= length[5] ? (jint)size : 0;
}
