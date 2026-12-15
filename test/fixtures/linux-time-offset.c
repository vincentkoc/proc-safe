#define _GNU_SOURCE
#include <fcntl.h>
#include <sched.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

#ifndef CLONE_NEWTIME
#define CLONE_NEWTIME 0x80
#endif

/* exec enters this new time namespace after its offset has been set. */
int main(int argc, char **argv) {
    if (argc < 3) return 2;
    if (unshare(CLONE_NEWTIME) < 0) { perror("unshare"); return 1; }
    int fd = open("/proc/self/timens_offsets", O_WRONLY | O_CLOEXEC);
    if (fd < 0) { perror("open timens_offsets"); return 1; }
    size_t length = strlen(argv[1]);
    if (write(fd, argv[1], length) != (ssize_t)length) { perror("write timens_offsets"); return 1; }
    if (close(fd) < 0) { perror("close timens_offsets"); return 1; }
    execv(argv[2], argv + 2);
    perror("execv");
    return 1;
}
