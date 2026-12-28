import java.io.File;
import java.net.URL;
import java.net.URLClassLoader;
import java.util.Arrays;
import org.teavm.tooling.TeaVMTargetType;
import org.teavm.tooling.TeaVMTool;
import org.teavm.vm.TeaVMOptimizationLevel;

// Usage: java -cp <teavm jars>:<kernel classes> BuildJava.java <kernel classes> <output dir>
public class BuildJava {
    public static void main(String[] args) throws Exception {
        var tool = new TeaVMTool();
        tool.setTargetType(TeaVMTargetType.WEBASSEMBLY_GC);
        tool.setMainClass("Kernel");
        tool.setClassLoader(new URLClassLoader(new URL[] {new File(args[0]).toURI().toURL()},
                BuildJava.class.getClassLoader()));
        tool.setTargetDirectory(new File(args[1]));
        tool.setTargetFileName("java.wasm");
        tool.setOptimizationLevel(TeaVMOptimizationLevel.FULL);
        tool.setObfuscated(true);
        tool.generate();
        var problems = tool.getProblemProvider().getSevereProblems();
        if (!problems.isEmpty()) {
            for (var problem : problems) {
                System.err.println(problem.getText() + " " + Arrays.toString(problem.getParams()));
            }
            System.exit(1);
        }
    }
}
