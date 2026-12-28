// Command mygopkg packs and verifies .mygopkg archives with Ed25519 signatures.
package main

import (
	"os"

	"mygotsx/archive"
)

func main() {
	os.Exit(archive.RunCLI(os.Args[1:], os.Stdout, os.Stderr))
}
