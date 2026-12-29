// Command mygotsx is the Go-native build/dev CLI for mygo-tsx.
package main

import (
	"os"
)

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
